# Feature Specification: CP Central Auth Consumer

**Feature Branch**: `002-cp-central-auth`

**Created**: 2026-07-06

**Status**: Draft

**Input**: User description: "CP-Umbau auf den zentralen Auth-Flow. Das CP (cp.xenoria.de) verliert seine eigene Authentication-/Linking-UI und wird zu einem reinen Staff-Consumer des AUTH-1-Dienstes."

## Overview

The Control Panel (CP) is the staff-facing web interface. Today it owns its own
login form, account-linking hints, and password flows, and it talks to the
backend as a self-contained authentication client. This feature turns the CP
into a **pure staff consumer** of the central authentication service ("auth."):
identity, account linking, and password management move to auth., while the CP
only *consumes* a staff-scoped session obtained through a redirect-based
authorization-code flow. All existing staff features (permission/rank
management, player search, punishments, economy) stay exactly as they are — only
the authentication substrate changes.

## Clarifications

### Session 2026-07-06

- Q: Are the existing CP redeem pages (`set-password`, `reset-password`) also removed and moved to auth.? → A: Yes — remove both; the set-a-password / linking-completion surface lives in auth. only.
- Q: How is the CP sign-in entry triggered — automatic redirect or an explicit "Sign in" button? → A: Automatic — the former login route (and any unauthenticated hit on a protected route) redirects straight to auth.; there is no CP-owned login screen or button.
- Q: Is the removal of CP-owned auth/linking/password UI part of this feature or a deferred follow-up? → A: Part of this feature; the "auth. is in production" condition is a deploy/merge precondition (release ordering), not a runtime feature flag in the CP.
- Q: What next step does the "no access" (non-staff) state offer? → A: A clear message plus a single action that signs the user out and sends them back through the auth. sign-in entry (i.e. retry / switch account); no CP-internal navigation is offered.
- Q: Where is the authorization-code→staff-token exchange and CP cookie issuance performed? → A: By a CP-owned server-side component (the CP's own backend-for-frontend), which holds the client secret and issues the first-party, host-only CP cookie; never the browser and never a shared/other-consumer service.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Staff member signs in via the central auth service (Priority: P1)

A staff member opens the CP. Instead of a CP login form, the CP sends them to
the central auth service to prove their identity. After authenticating there,
they are returned to the CP, which silently establishes its own staff session
and lands them on the dashboard.

**Why this priority**: Without a working sign-in path, the CP is unusable. This
is the core of the feature and the minimum viable slice — everything else builds
on a staff member being able to get in.

**Independent Test**: Starting unauthenticated, trigger the CP's sign-in entry
point, complete identity confirmation at auth., and verify the user returns to
the CP fully authenticated with a working staff session and can reach a
protected page (e.g. the dashboard).

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor opens a protected CP page, **When** the CP
   sign-in entry point is triggered, **Then** the visitor is redirected to the
   central auth service rather than shown a CP-owned login form.
2. **Given** a staff member has confirmed their identity at auth. and is returned
   to the CP with an authorization code, **When** the CP processes the return,
   **Then** the CP establishes a staff-scoped session and the user is taken to
   their intended destination (or the default landing page).
3. **Given** a staff member with an active staff session reloads the CP or
   returns later within the session lifetime, **When** the app starts, **Then**
   the session is restored silently without a new trip to auth. and without a
   flash of a sign-in screen.
4. **Given** a staff session's short-lived access has expired but the CP session
   is still valid, **When** the user performs an action, **Then** the CP renews
   access transparently and the action succeeds without the user re-authenticating.

---

### User Story 2 - Non-staff user is cleanly refused (Priority: P1)

A user who has a valid identity but no staff entitlement completes identity
confirmation at auth. and returns to the CP. Because they lack staff authority,
no staff session can be issued. The CP shows a clear, self-explanatory
"no access" message instead of a broken or half-authenticated state.

**Why this priority**: The staff gate is a security boundary. A confusing or
broken failure state here erodes trust and can look like an app bug or, worse, a
partial session. It must be handled as deliberately as the success path, so it
ships alongside P1 sign-in.

**Independent Test**: Complete the return-to-CP flow as an identity that has no
staff entitlement and verify the CP presents an explicit "no access" screen, holds
no usable session, and offers a sane next step (e.g. sign out / try another account).

**Acceptance Scenarios**:

1. **Given** a returning user whose identity has no staff entitlement, **When**
   the CP attempts to establish the staff session, **Then** the CP shows a clear
   "you don't have access to the CP" message and does not land the user in the
   protected app.
2. **Given** the "no access" state is shown, **When** the user looks for a next
   step, **Then** they are offered a clear action (such as signing out or
   retrying with a different account) rather than being stranded.
3. **Given** the refusal occurred, **When** the CP finishes handling it, **Then**
   no partial or unusable session artifacts remain that would cause repeated
   errors on subsequent navigation.

---

### User Story 3 - Removal of CP-owned identity/linking/password UI (Priority: P2)

Account linking (connecting a Minecraft account to a web account) and password
changes no longer live in the CP; they are owned by auth. The CP no longer
presents its own login form, linking hints/flows, or password-change UI.

**Why this priority**: This is cleanup that reduces surface area and prevents two
sources of truth for identity. It depends on auth. already providing these flows
in production, so it is sequenced after the core consumer flow works.

**Independent Test**: Inspect the CP for any login form, MC↔web linking UI, or
password-change/redeem UI and confirm none remain reachable; confirm that entry
points that previously led to those flows now either redirect to auth. or are
gone.

**Acceptance Scenarios**:

1. **Given** the CP is deployed as a pure consumer, **When** a user looks for a
   login form, MC↔web linking UI, or password/redeem UI (including
   `set-password` and `reset-password`) inside the CP, **Then** none is present
   in the CP.
2. **Given** auth. is confirmed to provide identity, linking, and password flows
   in production, **When** the corresponding CP UI is removed, **Then** the
   removal happens only after that confirmation (never leaving users with no path
   to those actions).
3. **Given** a user needs to link an account or change a password, **When** they
   are in the CP, **Then** they are guided/redirected to auth. rather than served
   a CP-owned flow.

---

### Edge Cases

- **Missing/invalid authorization code on return**: If the CP is reached without
  a valid authorization code (tampered URL, expired/already-used code, direct
  navigation to the return path), the CP MUST fail safe — no session is
  established and the user is shown a recoverable state (retry sign-in), not a
  crash.
- **Single-use code replay**: An authorization code that has already been
  exchanged MUST NOT yield a second session; the CP treats a re-used/expired code
  as a failed return.
- **Open-redirect protection**: The post-sign-in destination MUST be constrained
  to CP-internal locations so the return flow cannot be abused to bounce users to
  an arbitrary external site.
- **Session renewal failure**: If transparent renewal of the staff session fails
  (revoked, expired beyond the session lifetime, or session invalidated by a
  password change at auth.), the CP MUST drop to unauthenticated and route the
  user back through the sign-in entry point without looping.
- **Cross-consumer isolation**: A session established for another consumer
  (auth. or casino.) MUST NOT be usable to authenticate the CP; only a
  CP-scoped session authenticates the CP.
- **User abandons auth.**: If the user never completes identity confirmation at
  auth. and returns/navigates back, the CP remains cleanly unauthenticated.
- **Staff entitlement revoked mid-session**: If a staff member loses entitlement
  during an active session, protected staff actions are refused by the backend;
  the CP surfaces this as a clear access error rather than a generic failure.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The CP MUST NOT present its own login form or login screen. The
  CP's sign-in entry MUST be an **automatic** redirect to the central auth
  service: any unauthenticated hit on a protected route — and the former
  `/login` route — redirects straight to auth. with no intermediate CP-owned
  login page or "sign in" button.
- **FR-002**: On return from the central auth service, the CP MUST obtain a
  CP/staff-scoped session by exchanging the returned single-use authorization
  code via a **CP-owned server-side component** (the CP's own
  backend-for-frontend) that holds the client secret; the exchange credentials
  MUST never reach the browser and MUST never be delegated to a shared or
  other-consumer service. This CP-owned server component is also responsible for
  issuing the first-party, host-only CP session cookie to the browser.
- **FR-003**: The CP MUST NOT treat the authorization code, or a confirmed
  identity alone, as a usable access credential; only the exchanged staff-scoped
  session grants access.
- **FR-004**: The CP MUST maintain its own CP-scoped session renewal cycle so
  that expired short-lived access is renewed transparently without sending the
  user back to auth.
- **FR-005**: The CP MUST restore an existing valid CP session silently on app
  start, without a sign-in screen flash and without an unnecessary redirect to
  auth.
- **FR-006**: When the central service refuses to issue a staff session because
  the returning identity has no staff entitlement, the CP MUST show a clear
  "no access to the CP" message and MUST NOT enter a partial/broken authenticated
  state.
- **FR-007**: The CP "no access" state MUST present a clear message plus a
  single recovery action that signs the user out and sends them back through the
  auth. sign-in entry (retry / switch account); it MUST NOT offer CP-internal
  navigation, and MUST leave no unusable session artifacts behind.
- **FR-008**: The CP MUST remove the MC↔web account-linking UI (including any
  in-CP linking hints); account linking is owned by auth. The CP MUST route
  users needing linking to auth.
- **FR-009**: The CP MUST remove the password-management UI, **including the
  `set-password` and `reset-password` redeem landing pages**; both password
  changes and the set-a-password/linking-completion redeem flow are owned by
  auth. The CP MUST route users needing these to auth.
- **FR-010**: Removal of CP-owned auth/linking/password UI (FR-008, FR-009) is
  part of this feature but MUST be sequenced so it lands only after auth.
  provides those flows in production. This gating is a **deploy/merge
  precondition (release ordering)** — NOT a runtime feature flag in the CP.
- **FR-011**: All existing staff features (permission/rank-management UI, player
  search, punishment templates, economy views, and the permission surface) MUST
  continue to function unchanged; only the authentication substrate changes.
- **FR-012**: The CP MUST call its backend same-origin (via the CP's own
  `/api` path) rather than directly against the backend host, so that the CP's
  session cookie is first-party to the CP origin.
- **FR-013**: The CP's session cookie MUST be scoped to the CP origin only
  (host-only, no domain-wide attribute), so it cannot be shared with or used by
  other consumers (auth., casino.). This per-consumer isolation MUST hold.
- **FR-014**: The CP session cookie MUST be non-readable by client scripts,
  transmitted only over secure connections, and restricted to same-site requests.
- **FR-015**: The CP MUST constrain the post-sign-in return destination to
  CP-internal locations (no open redirect to arbitrary external sites).
- **FR-016**: On any unrecoverable session failure (invalid/replayed code,
  refused renewal, revoked/invalidated session), the CP MUST fail safe to an
  unauthenticated state and route the user back through the sign-in entry point
  without looping.
- **FR-017**: The feature MUST support a local development setup on macOS in
  which the CP, auth., and casino. are reachable over per-subdomain hostnames on
  the loopback address using a non-mDNS-colliding TLD, HTTPS is terminated
  locally, and the CP reaches its backend same-origin — so cookie/redirect
  behavior matches production.
- **FR-018**: The CP MUST build strictly against the AUTH-1 contract
  (`WEB_API.md`); where the contract and any existing CP behavior disagree, the
  contract wins.

### Key Entities *(include if data involved)*

- **Staff Session**: The CP-scoped authenticated session for a staff member.
  Comprises a short-lived access grant (staff-audience) and a longer-lived
  renewal capability scoped to the CP origin. Distinct and isolated from sessions
  of other consumers.
- **Authorization Code**: A short-lived, single-use token returned by the auth
  service after identity confirmation. Not itself an access credential; must be
  exchanged server-side for a staff session.
- **Staff Identity/Profile**: The backend-authoritative identity of the signed-in
  staff member (identifier, display name, effective permission set for UI gating,
  primary role). Used for display and best-effort UI gating only; authorization
  remains backend-enforced.
- **Staff Entitlement (Staff Gate)**: The server-side condition that an identity
  must satisfy (an active staff-rank role) to be issued a staff session. Absence
  produces the "no access" outcome rather than a session.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A staff member can sign in end-to-end — from opening the CP, through
  identity confirmation at the central service, to landing authenticated on a
  protected CP page — with no CP-owned login form involved.
- **SC-002**: 100% of returning identities that lack staff entitlement see a clear
  "no access" message and 0% end up in a partial or broken authenticated state.
- **SC-003**: A staff member who reloads the CP within their session lifetime is
  restored to an authenticated state without being redirected to the auth service
  and without a visible sign-in screen.
- **SC-004**: Short-lived access expiry during active use is renewed transparently
  in 100% of cases where the CP session is still valid, with no user-visible
  re-authentication.
- **SC-005**: No login form, MC↔web linking UI, or password-change UI is reachable
  anywhere in the CP after the change.
- **SC-006**: A session belonging to another consumer cannot be used to
  authenticate the CP (0% cross-consumer session reuse).
- **SC-007**: All previously working staff features remain fully functional after
  the change (no regressions in permission/rank management, player search,
  punishments, or economy views).
- **SC-008**: A developer can run the full sign-in flow locally with the same
  cookie/redirect behavior as production (same-origin API, first-party CP-scoped
  cookie, cross-site auth→CP redirect carrying only the authorization code).

## Assumptions

- The central auth service ("auth.") already provides — or will provide before
  the CP-owned UI is removed — production-ready identity confirmation, MC↔web
  account linking, and password-change flows. CP UI removal is gated on this.
- The backend implements the AUTH-1 redirect/authorization-code flow, the
  staff-audience gate, and per-scope refresh cookies as described in `WEB_API.md`;
  this feature consumes that contract and does not change it.
- The CP is served on its own subdomain and can expose a same-origin `/api` path
  routed to the backend (via the local reverse proxy in development and the
  equivalent in production).
- Casino. and auth. functionality, and the staff features themselves, are out of
  scope for this feature — only the CP's auth substrate changes.
- The staff member has already established a web account and any required MC↔web
  linking through auth.; the CP does not create or link accounts.
- Standard secure-web defaults apply for cookie security, session lifetimes, and
  error messaging where the contract does not specify otherwise.

## Out of Scope

- Any change to the staff features themselves (permission/rank management, player
  search, punishments, economy).
- Any change to casino. or to auth.'s own functionality.
- Building the identity, linking, or password flows (those live in auth.).
- Changes to backend contracts or server-side auth mechanics.
