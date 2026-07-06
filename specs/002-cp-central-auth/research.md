# Phase 0 Research: CP Central Auth Consumer

All unknowns from Technical Context resolved below. Decisions are grounded in
`WEB_API.md` (AUTH-1, source of truth) and the existing CP architecture.

## R1. How the CP obtains a staff session (redirect + code exchange)

**Decision**: Redirect-based authorization-code flow with a **server-side (BFF)
code exchange**, reusing the existing silent-refresh boot flow to mint the access
token.

Flow:
1. Unauthenticated → CP does a full-page redirect to
   `${AUTH_BASE_URL}/login?clientId=${CP_CLIENT_ID}&redirectUri=${CP_REDIRECT_URI}`.
2. `auth.` confirms credentials (`POST /api/web-auth/login`, owned by auth.),
   produces a single-use `code`, and redirects the browser back to the CP's
   allow-listed `redirectUri` carrying the code.
3. The CP callback Route Handler (`/auth/callback`, server runtime) reads the
   code and calls `POST /api/web-auth/token` with `{ code, clientId, clientSecret }`
   **server-to-server**.
4. On `200`, the backend returns `AccessTokenResponse` + `Set-Cookie:
   mcweb_cp_refresh=…`. The callback **relays that cookie** to the browser
   (host-only `cp.`, httpOnly, Secure, SameSite=Strict, `Path=/api/web-auth/session`)
   and 302-redirects into the app (return path, default `/dashboard`).
5. The app boots and the existing `AuthProvider` silent refresh
   (`POST /api/web-auth/session/refresh`, cookie + `X-Refresh`) mints the access
   token into memory; `GET /api/web/me` fills identity → authenticated.

**Rationale**: Reusing the boot-time silent refresh means the access token never
travels in a URL (no leak via history/referer/logs) and the in-memory-token +
single-flight-refresh model (Principle III) is preserved untouched. The single-use
`code` is consumed exactly once (server-side); the immediately-following refresh
consumes `mcweb_cp_refresh` #1 → rotates to #2 (normal rotation, no reuse alarm).

**Alternatives considered**:
- *Return the access token from the callback to the client (query/hash/body)*:
  rejected — puts a bearer in the URL or requires a bespoke handoff; the refresh
  cookie already gives us the token via the existing path.
- *Browser-side token exchange*: rejected — would require the client secret in
  the bundle (violates Principle III, non-negotiable).

## R2. Where the exchange runs and how the cookie stays first-party to `cp.`

**Decision**: A Next.js **Route Handler** at `src/app/auth/callback/route.ts`
(Node runtime) performs the exchange via a server-only module
`src/lib/server/auth-exchange.ts`. It fetches the backend at a **server-only
origin** (`CP_BACKEND_ORIGIN`, e.g. `http://localhost:8080` in dev), reads the
backend's `Set-Cookie: mcweb_cp_refresh=<value>`, extracts the value, and
**re-emits the cookie on the CP (cp.) response** with the exact attributes
`HttpOnly; Secure; SameSite=Strict; Path=/api/web-auth/session` and **no `Domain`**
(host-only).

**Rationale**: Re-emitting the cookie from the `cp.` response guarantees it is
host-only to `cp.` regardless of where the exchange fetch went, satisfying
FR-012/013/014 (first-party, per-consumer isolation, httpOnly/Secure/Strict).
Because the cookie's `Path` is `/api/web-auth/session`, the browser later sends it
to same-origin `/api/web-auth/session/refresh` and `/logout`, which the reverse
proxy routes to the backend — so refresh/logout keep working with zero client
changes to those paths.

**Alternatives considered**:
- *BFF fetches backend via same-origin HTTPS (`https://cp.xenoria.test/api/...`)
  and passes the `Set-Cookie` straight through*: viable in prod but in dev
  requires the Node server to trust Caddy's `local_certs`. Re-emitting the cookie
  ourselves avoids that and gives explicit control of the attributes.
- *Let the backend set a domain-wide `.xenoria` cookie*: rejected — violates
  per-consumer isolation (FR-013) and the contract's scope-isolation model.

## R3. Preserving the intended destination across the cross-site round-trip

**Decision**: Store the sanitized intended internal path in a **short-lived,
httpOnly cookie** (`cp_post_login_redirect`, `Path=/`, SameSite=Lax so it
survives the cross-site return, ~10 min Max-Age) set by the `/login` Route
Handler before redirecting to auth. The `/auth/callback` handler reads and clears
it, then redirects to that path (default `/dashboard`).

**Rationale**: `WEB_API.md` does not guarantee that `auth.` echoes an OAuth
`state`/return parameter (its `AuthCodeResponse` is `{ code, redirectUri }` and
`redirectUri` is exact-match allow-listed). A CP-owned cookie makes the return
destination independent of auth.'s behavior and cannot be tampered with by the
user. SameSite=Lax is required (Strict would drop the cookie on the cross-site
top-level navigation back from auth.). The value is always re-validated as an
internal path (R4) before use.

**Alternatives considered**:
- *Encode return path in `redirectUri`*: rejected — the allow-list is exact-match,
  so a dynamic query/path would fail `redirect_uri_not_allowed`.
- *Rely on auth. echoing `state`*: deferred — usable only if confirmed on the
  auth. side; the cookie approach needs no such guarantee.

## R4. Open-redirect protection

**Decision**: Both the pre-redirect return path (stored in R3) and the post-login
target are validated to be **CP-internal, same-origin relative paths**: must start
with a single `/`, must not start with `//` or `/\`, must not contain a scheme or
authority. Anything failing validation falls back to `/dashboard`. The
`redirectUri` sent to auth. is a **fixed, allow-listed** value (`CP_REDIRECT_URI`),
never user-derived.

**Rationale**: Satisfies FR-015. Keeps the cross-site hop constrained to the one
allow-listed callback and prevents the return step from bouncing users off-site.

## R5. Same-origin API base + SSE

**Decision**: `NEXT_PUBLIC_API_BASE_URL` becomes empty (same-origin). The Axios
client `baseURL` and the economy SSE client both resolve `/api/...` relative to
the current origin (`cp.`). The reverse proxy routes `/api/*` → backend. Server-
side code uses the separate `CP_BACKEND_ORIGIN` env for direct backend access.

**Rationale**: FR-012 — same-origin makes the refresh cookie first-party without
CORS. Relative URLs work for both `fetch`/Axios and the SSE client (EventSource/
fetch-SSE resolve relative to the page origin). The config's "empty base warning"
is updated to reflect that empty now means "intentional same-origin".

**Alternatives considered**:
- *Keep absolute backend origin + CORS + `SameSite=None` cookie*: rejected —
  cross-site cookie is not first-party to `cp.`, breaks per-consumer isolation and
  the `SameSite=Strict` requirement.

## R6. DTO alignment with the current contract

**Decision**: Update `src/lib/api/types.ts`:
- Rename `TokenPairResponse` → `AccessTokenResponse` and add `audience: string`
  (contract: `{ accessToken, accessExpiresAtEpochMilli, audience,
  refreshExpiresAtEpochMilli }`). Returned by `token` and `session/refresh`.
- Remove `LoginRequest` and `RedeemRequest` (login + redeem leave the CP).
- Add `TokenExchangeRequest { code, clientId, clientSecret }` (used server-side).
- `MeResponse`, `PrimaryRole` unchanged.

**Rationale**: Principle I — model the real wire shape. `refresh` still returns the
same object type; `client.ts` `performRefresh` only changes its generic type.

## R7. Staff-gate refusal handling

**Decision**: The callback treats exchange responses as: `200` → set cookie +
redirect to return path; `403 staff_gate_denied` → redirect to `/no-access`;
`410 authorization_code_invalid` / `401 consumer_client_invalid` / missing code /
any other → redirect to a recoverable error state that offers "try sign-in again"
(re-enters `/login`). No refresh cookie is ever set on non-200. `/no-access`
offers a single action: sign out (clear any state) and return through the sign-in
entry (FR-006/007, US2).

**Rationale**: FR-006/007/016. The refusal is an *issuance-time* failure, so it is
caught deterministically at the exchange, never producing a half-session.

## R8. Removals gated on auth. production readiness

**Decision**: Implement the new consumer flow **and** the removals (login form,
`redeem` service/form, `set-password`/`reset-password` pages, `login()` service,
dead DTOs/config) in this feature. The "auth. is live in production" condition is
enforced as a **release/merge-ordering precondition** (this branch merges/deploys
only after auth. ships the identity/linking/password flows) — not a runtime flag
in the CP (per spec Clarification Q3).

**Rationale**: Avoids shipping a dead runtime flag; keeps the CP simple. The gating
is an operational sequencing concern captured in quickstart + the tasks phase.

## R9. Local development environment (macOS)

**Decision**: `/etc/hosts` maps `auth.xenoria.test`, `cp.xenoria.test`,
`casino.xenoria.test` → `127.0.0.1`. Caddy terminates HTTPS with `local_certs` and,
per subdomain, routes `/api/*` → `localhost:8080` (backend) and everything else →
the subdomain's Next dev server (`cp.` → `:3001`, `auth.` → `:3000`, `casino.` →
`:3002`). The CP `dev`/`start` scripts bind port `3001`.

**Rationale**: FR-017 / SC-008 — identical cookie/redirect behavior to prod
(same-origin `/api`, first-party host-only cookie, deliberate cross-site auth→cp
redirect). `.test` avoids the mDNS collision that `.local` causes on macOS. Full
recipe (hosts entries, Caddyfile, env) lives in `quickstart.md`.

## Consolidated open item (Principle I)

The single non-`WEB_API.md` detail is **how `auth.` returns the code to the CP**
(query param name; whether `state` is echoed). Resolved defensively: the CP reads
the code from the callback query and keeps the return path in its own cookie (R3),
so it does not depend on `state`. Before implementing the two lines that read the
code param, confirm the exact param name against the auth. consumer / backend
redirect behavior. This is a confirmation step, not a design unknown.
