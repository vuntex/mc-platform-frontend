---

description: "Task list for CP Central Auth Consumer"
---

# Tasks: CP Central Auth Consumer

**Input**: Design documents from `/specs/002-cp-central-auth/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/auth-flow.md, quickstart.md

**Tests**: OPTIONAL. Not explicitly requested in the spec, but this is high-risk
auth code and Vitest is already configured. A small set of targeted unit tests is
included and clearly marked `(OPTIONAL)`; skip them without breaking any phase.

**Organization**: Tasks are grouped by user story. Foundational edits are kept
**non-destructive** (renames + additions) so the build stays green after each
phase; all deletions live in US3.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 / US2 / US3
- File paths are exact and relative to repo root.

## Path Conventions

Next.js 15 App Router single project: source under `src/`, tests co-located or
under the file's folder using Vitest (`vitest.config.mts`).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Local/dev wiring that the new same-origin + BFF model needs.

- [ ] T001 Bind the CP dev/prod servers to port 3001 in `package.json` (`"dev": "next dev -p 3001"`, `"start": "next start -p 3001"`).
- [ ] T002 Add the new environment variables to `.env.example` (same-origin `NEXT_PUBLIC_API_BASE_URL=` empty; server-only `AUTH_BASE_URL`, `CP_BACKEND_ORIGIN`, `CP_CLIENT_ID`, `CP_CLIENT_SECRET`, `CP_REDIRECT_URI`) with comments matching `quickstart.md` §4; mirror the values into local `.env.local`.
- [ ] T003 [P] Add a local dev `Caddyfile` at repo root (or `dev/Caddyfile`) implementing the per-subdomain routing from `quickstart.md` §2 (`/api/*` → `localhost:8080`, else → the subdomain's Next server; `cp.` → `:3001`), and document the `/etc/hosts` entries in `README.md`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Same-origin API base, DTO alignment, and the pure helper/env modules
every story needs. **Non-destructive only** — no file deletions here.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T004 In `src/lib/config.ts`, switch the API base to same-origin: keep `API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? ""` but update the empty-value guidance so empty now means "intentional same-origin `/api` via the reverse proxy" (not a misconfiguration warning).
- [ ] T005 [P] In `src/lib/api/types.ts`, rename `TokenPairResponse` → `AccessTokenResponse`, add `audience: string`, and add `TokenExchangeRequest { code: string; clientId: string; clientSecret: string }`. Do NOT remove `LoginRequest`/`RedeemRequest` yet (removed in US3 to keep the build green).
- [ ] T006 In `src/lib/api/client.ts`, update `performRefresh` to type the response as `AccessTokenResponse` (was `TokenPairResponse`) and confirm `baseURL: API_BASE_URL` now resolves same-origin `/api/*`. Keep single-flight refresh + one-retry-on-401 exactly as-is.
- [ ] T007 [P] Create `src/lib/server/env.ts` (server-only) that reads and validates `AUTH_BASE_URL`, `CP_BACKEND_ORIGIN`, `CP_CLIENT_ID`, `CP_CLIENT_SECRET`, `CP_REDIRECT_URI`; throws a clear error if any is missing. Add `import "server-only";` at the top so it can never be bundled into client code.
- [ ] T008 [P] Create `src/lib/auth/sign-in.ts` with `sanitizeReturnPath(raw): string` (accept only single-leading-slash internal relative paths; reject `//`, `/\`, scheme/authority; fallback `/dashboard`) and `buildAuthSignInUrl(): string` (constructs `${AUTH_BASE_URL}/login?clientId=…&redirectUri=…` from server env). Per research R4.

**Checkpoint**: Same-origin base + aligned DTOs + helper/env modules in place; `tsc --noEmit` green. User stories can begin.

---

## Phase 3: User Story 1 - Staff member signs in via the central auth service (Priority: P1) 🎯 MVP

**Goal**: Unauthenticated users are redirected to auth.; on return, a CP-owned
BFF exchanges the code for a staff session, relays the host-only refresh cookie,
and the app boots into an authenticated session.

**Independent Test**: From unauthenticated, opening the CP redirects to auth.;
completing identity as a staff user returns to the CP and lands authenticated on
`/dashboard` with a `mcweb_cp_refresh` cookie on `cp.` — no CP login form shown.

### Tests for User Story 1 (OPTIONAL) ⚠️

- [X] T009 [P] [US1] Unit test `sanitizeReturnPath` (accepts `/dashboard`, `/players/x`; coerces `//evil.com`, `https://evil.com`, `/\evil`, `""` → `/dashboard`) in `src/lib/auth/sign-in.test.ts`.
- [X] T010 [P] [US1] Unit test the exchange status→outcome mapping (200→redirect+cookie, 403→/no-access, 410/401/none→retry, never cookie on non-200) in `src/lib/server/auth-exchange.test.ts`.

### Implementation for User Story 1

- [ ] T011 [US1] Create `src/lib/server/auth-exchange.ts` (`import "server-only"`): `exchangeCode(code)` POSTs `TokenExchangeRequest` to `${CP_BACKEND_ORIGIN}/api/web-auth/token` (server `fetch`), returns a discriminated result `{ ok: true, setCookie }` (raw backend `Set-Cookie` for `mcweb_cp_refresh`) or `{ ok: false, reason: "staff_gate" | "invalid_code" | "client_invalid" | "error" }` mapped from 403/410/401/other. Per contracts §A1.
- [X] T012 [US1] Add `src/app/login/route.ts` (GET Route Handler) and delete `src/app/login/page.tsx`: sanitize `?redirect=`, set `cp_post_login_redirect` cookie (`HttpOnly; Secure; SameSite=Lax; Path=/; ~10 min`), then 302 to `buildAuthSignInUrl()`. Renders no form. Per contracts §B1 + research R3/R4.
- [X] T013 [US1] Add `src/app/auth/callback/route.ts` (GET Route Handler): read `code`; if absent → 302 to `/login`; else call `exchangeCode`. On `ok` → re-emit `mcweb_cp_refresh` on the response as `HttpOnly; Secure; SameSite=Strict; Path=/api/web-auth/session` (no `Domain`), read+clear `cp_post_login_redirect`, 302 to the sanitized return path; on `staff_gate` → 302 `/no-access`; on other → 302 `/login`. Never returns the access token to the browser. Per contracts §B2 + research R1/R2/R7.
- [X] T014 [US1] In `src/auth/auth-context.tsx`, remove `login(username,password)` and its `apiLogin` import; add `signIn(returnPath?)` that performs a full-page navigation to `/login?redirect=<path>`. Keep the boot-time silent refresh, `logout`, `me`, and `can` unchanged. Update the `AuthContextValue` type accordingly.
- [X] T015 [US1] In `src/app/(protected)/layout.tsx`, confirm the unauthenticated branch routes to `/login?redirect=<pathname>` (now the redirect Route Handler); no code change if already so, otherwise switch it to `signIn(pathname)`.

**Checkpoint**: A staff user can sign in end-to-end via auth. and land authenticated; boot silent refresh restores the session on reload (SC-001, SC-003, SC-004).

---

## Phase 4: User Story 2 - Non-staff user is cleanly refused (Priority: P1)

**Goal**: A returning identity without staff entitlement gets a clear "no access"
page and no usable session — never a partial/broken state.

**Independent Test**: Complete the return flow as a non-staff identity → CP shows
`/no-access`, no `mcweb_cp_refresh` cookie is set, and the page offers a single
sign-out/retry action.

### Tests for User Story 2 (OPTIONAL) ⚠️

- [X] T016 [P] [US2] Unit/route test asserting the callback maps a `403 staff_gate_denied` exchange result to a 302 → `/no-access` with **no** `Set-Cookie` header, in `src/app/auth/callback/callback.test.ts`.

### Implementation for User Story 2

- [X] T017 [US2] Create `src/app/no-access/page.tsx` using shadcn `Card`/`Alert`/`Button`: clear "Kein Zugang zum CP" message and a single action that navigates to `/login` (retry / switch account). Holds no session state. Per contracts §B3 (Principle V — proactive lock messaging).
- [X] T018 [US2] Verify (and wire if needed) the `staff_gate` branch from T013 lands on `/no-access` and that the recoverable-error branch (`invalid_code`/`client_invalid`/`error`) routes to `/login` without setting any cookie (FR-006, FR-007, FR-016).

**Checkpoint**: US1 and US2 both work; refusal is deterministic and leaves no session artifacts (SC-002).

---

## Phase 5: User Story 3 - Removal of CP-owned identity/linking/password UI (Priority: P2)

**Goal**: Remove the CP's login form, MC↔web-linking hints, and password/redeem
UI (including `set-password`/`reset-password`); route such needs to auth.

**⚠️ Release gate (FR-010)**: This phase must be merged/deployed only after auth.
provides identity/linking/password flows in production (release-ordering, not a
runtime flag). See quickstart §9.

**Independent Test**: No login form, MC↔web-linking UI, or password/redeem page is
reachable in the CP (`/account/*` → 404); staff features still work.

### Implementation for User Story 3

- [X] T019 [P] [US3] Delete `src/app/account/set-password/page.tsx` and `src/app/account/reset-password/page.tsx` (and the now-empty `src/app/account/` tree).
- [X] T020 [P] [US3] Delete `src/components/redeem-form.tsx`.
- [X] T021 [US3] In `src/lib/api/auth.ts`, remove `login()` and `redeem()` (and their imports/exports); keep `logout()`, `fetchMe()`, and the re-exported `refreshSession`.
- [X] T022 [US3] In `src/lib/api/types.ts`, remove `LoginRequest` and `RedeemRequest` (now unreferenced after T014/T021).
- [X] T023 [US3] In `src/lib/api/endpoints.ts`, remove `auth.login` and `auth.redeem`; keep `auth.refresh`/`auth.logout` and `SESSION_CSRF_PATHS`. Add a comment noting `/api/web-auth/token` is server-side only (used from `src/lib/server/auth-exchange.ts`), not a browser endpoint.
- [X] T024 [US3] In `src/lib/config.ts`, remove `PASSWORD_MIN_LENGTH` (only the deleted redeem form used it) and any leftover login/linking hint constants.
- [X] T025 [US3] Grep the repo for lingering references to the removed surface (`/web link` hint text, `RedeemForm`, `set-password`, `reset-password`, `apiLogin`, `redeem(`) and remove/redirect them so nothing points at deleted CP flows (FR-008, FR-009).

**Checkpoint**: All three stories complete; no CP-owned auth/linking/password UI remains (SC-005).

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T026 Run the quality gates and fix any fallout: `npm run typecheck`, `npm run lint`, `npm run build`.
- [X] T027 Security check: after `npm run build`, `grep -r "$CP_CLIENT_SECRET" .next` (and grep for the literal secret) returns nothing — confirm the client secret never entered the bundle (Principle III).
- [ ] T028 Execute the `quickstart.md` §7 manual verification against local Caddy + auth. covering SC-001…SC-008 (staff sign-in, non-staff refusal, reload persistence, transparent refresh, no login/redeem UI, host-only cookie, staff features intact). **(Manual gate — requires the running auth. service + Caddy + `.test` hosts; cannot be executed in CI/agent env. All automated gates (typecheck/lint/build/tests/secret-grep) pass.)**
- [X] T029 [P] Update `README.md` / `.env.example` docs to describe the same-origin `/api` model, the server-only env vars, and the local `.test` + Caddy setup; remove any stale references to direct `http://localhost:8080` API usage or the CP login form.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately.
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories.
- **US1 (Phase 3)**: Depends on Foundational. MVP.
- **US2 (Phase 4)**: Depends on Foundational; builds on the callback from US1 (T013). Independently testable once T013 exists.
- **US3 (Phase 5)**: Depends on US1 (login page replaced in T012, auth-context no longer imports `login` in T014) so deletions don't break the build. Gated on auth. production readiness for merge/deploy.
- **Polish (Phase 6)**: After the desired stories are complete.

### User Story Dependencies

- **US1 (P1)**: Independent after Foundational.
- **US2 (P1)**: Needs the callback route (T013) to exist; otherwise independent.
- **US3 (P2)**: Needs US1's login replacement + auth-context change to keep `tsc` green.

### Within Each User Story

- Optional tests before/with implementation.
- Server module + helpers before the routes that consume them.
- Callback route (T013) before US2 refusal wiring (T018).

### Parallel Opportunities

- Setup: T003 [P] alongside T001/T002.
- Foundational: T005, T007, T008 [P] (distinct files); T006 waits on T005.
- US1 tests T009/T010 [P]; implementation T011 before T013.
- US3 deletions T019/T020 [P]; T021–T025 touch shared API-layer files (sequential).

---

## Parallel Example: Foundational

```bash
# After T004, these touch distinct files and can run together:
Task: "Update DTOs in src/lib/api/types.ts (rename + add TokenExchangeRequest)"   # T005
Task: "Create server-only env module src/lib/server/env.ts"                        # T007
Task: "Create sign-in URL + return-path sanitizer src/lib/auth/sign-in.ts"         # T008
```

## Parallel Example: User Story 1 (tests)

```bash
Task: "Unit test sanitizeReturnPath in src/lib/auth/sign-in.test.ts"               # T009
Task: "Unit test exchange status mapping in src/lib/server/auth-exchange.test.ts"  # T010
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 Setup → 2. Phase 2 Foundational → 3. Phase 3 US1.
4. **STOP and VALIDATE**: staff sign-in end-to-end + reload persistence.
5. Demo the working central-auth sign-in.

### Incremental Delivery

1. Setup + Foundational → base ready.
2. US1 → staff sign-in works (MVP).
3. US2 → non-staff refusal is clean.
4. US3 → remove CP-owned auth/linking/password UI (merge only after auth. is live).
5. Polish → gates, security check, quickstart verification.

---

## Notes

- [P] = different files, no incomplete-task dependencies.
- Foundational is deliberately non-destructive; all deletions are in US3 so each
  phase leaves `tsc --noEmit` green.
- The access token never travels in a URL — the callback only establishes the
  refresh cookie; the browser mints the token via the existing boot refresh.
- Confirm the exact auth.→cp code query-param name before finalizing T013 (plan
  Constitution Check open item / research R1).
- Commit after each task or logical group.
