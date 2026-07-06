# Implementation Plan: CP Central Auth Consumer

**Branch**: `002-cp-central-auth` | **Date**: 2026-07-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-cp-central-auth/spec.md`

## Summary

Turn the Control Panel (CP) from a self-contained auth client into a **pure
staff consumer** of the central auth service. The CP stops owning any login,
MC↔web-linking, or password/redeem UI. Sign-in becomes an automatic full-page
redirect to `auth.`; on return, a **CP-owned server-side component (a Next.js
Route Handler acting as a backend-for-frontend / BFF)** exchanges the single-use
authorization code for an `aud:"staff"` token via `POST /api/web-auth/token`
(holding the client secret server-side), then relays a **host-only, first-party
`mcweb_cp_refresh` cookie** to the browser and redirects into the app. The
existing in-memory-access-token + silent-refresh boot flow is reused unchanged:
the browser mints its access token from the freshly-set refresh cookie. Staff-gate
refusal (`403 staff_gate_denied`) is caught at exchange time and routed to a clear
"no access" page. All backend calls move to **same-origin `/api`** (via the local
Caddy reverse proxy in dev, the equivalent in prod) so the refresh cookie is
first-party to `cp.` and isolated from `auth.`/`casino.`.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19, Next.js 15 (App Router)

**Primary Dependencies**: Next.js 15, React 19, Axios 1.7 (browser client), Radix
UI / shadcn, Tailwind CSS 3. Server-to-server exchange uses the Next.js runtime
`fetch` (not Axios — see Complexity Tracking).

**Storage**: None client-side beyond the in-memory access-token store
(`src/lib/api/token-store.ts`) and the httpOnly refresh cookie set by the backend.

**Testing**: `tsc --noEmit` (typecheck), `next lint`, `next build`. Vitest exists
and is used for targeted unit tests where valuable (not a mandatory gate).

**Target Platform**: Modern browsers; Next.js server runtime for the BFF route.
Served on subdomain `cp.` behind a reverse proxy that also exposes same-origin
`/api/*` → Spring backend.

**Project Type**: Web application frontend (Next.js) with a thin server-side BFF
route for the token exchange. Backend is a separate, fixed Spring service.

**Performance Goals**: Standard web-app expectations. Sign-in redirect + code
exchange completes within a normal navigation round-trip; silent refresh on boot
resolves before first meaningful paint (existing loader behavior preserved).

**Constraints**:
- Client secret MUST stay server-side (never in the client bundle / never
  `NEXT_PUBLIC_*`).
- Access token in memory only; refresh token only in an httpOnly, Secure,
  SameSite=Strict, **host-only** (no `Domain`) cookie scoped to `cp.`.
- All browser→backend traffic is same-origin `/api/*`.
- Build strictly against `WEB_API.md` (AUTH-1); contract wins on any conflict.

**Scale/Scope**: Small staff user base. Scope is the CP auth substrate only —
~4 new files, edits to the API/config layer, and removal of the login/redeem/
account surface. No changes to staff feature pages.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Evaluated against `.specify/memory/constitution.md` v1.0.0.

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Backend Contract Fidelity (NON-NEGOTIABLE) | ✅ Pass | All consumed endpoints (`/api/web-auth/token`, `/session/refresh`, `/session/logout`, `/api/web/me`) taken verbatim from `WEB_API.md`. New DTOs (`AccessTokenResponse`, `TokenExchangeRequest`) modeled in `types.ts`. **Open item** confirmed in research: the exact `auth.→cp` redirect param carrying the code and whether `state` is echoed are auth.-side details not in `WEB_API.md`; mitigated by not depending on echoed `state` (return path stored in a CP-set temp cookie). Must be confirmed against the auth. consumer before coding those two lines. |
| II. Type Safety & Build Integrity | ✅ Pass | New DTOs are explicit; no `any`. Removals delete dead types. `tsc --noEmit` + `next build` remain green gates. |
| III. Security & Auth Hygiene (NON-NEGOTIABLE) | ✅ Pass | Access token stays in-memory; refresh token stays httpOnly cookie (now host-only + scope-isolated — strictly stronger). CSRF `X-Refresh` header + `withCredentials` preserved. Single-flight refresh + one-retry-on-401 in the central client preserved. Client secret is server-only env, never bundled. |
| IV. Centralized, Layered Architecture | ⚠ Justified deviation | Browser calls still funnel through the central Axios instance. The **server-side** code exchange cannot use the browser Axios client (it needs the secret and runs in the Node runtime). It is isolated in a dedicated server-only module `src/lib/server/auth-exchange.ts` — see Complexity Tracking. |
| V. Consistent UI & UX System | ✅ Pass | New `/no-access` and error states use existing shadcn `Card`/`Alert`/`Button` primitives; lock/refusal reasons communicated proactively (Principle V). |

**Gate result: PASS** (one justified deviation recorded below; one contract
open-item resolved in research with a low-risk assumption + explicit
pre-implementation confirmation step).

## Project Structure

### Documentation (this feature)

```text
specs/002-cp-central-auth/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output (local dev: /etc/hosts, Caddy, env)
├── contracts/
│   └── auth-flow.md     # Consumed backend endpoints + CP-internal route contracts
└── tasks.md             # Phase 2 output (/speckit-tasks — NOT created here)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── login/
│   │   └── route.ts              # NEW (replaces page.tsx): 302 → auth. sign-in;
│   │                             #   sets short-lived post-login return cookie
│   ├── auth/
│   │   └── callback/
│   │       └── route.ts          # NEW: BFF — code→token exchange, cookie relay,
│   │                             #   redirect to return path / /no-access / error
│   ├── no-access/
│   │   └── page.tsx              # NEW: staff-gate refusal UI (message + sign-out/retry)
│   ├── (protected)/             # UNCHANGED staff features (dashboard, players,
│   │   └── …                     #   roles, punishments, economy)
│   └── account/                 # DELETED (set-password, reset-password redeem pages)
│
├── auth/
│   └── auth-context.tsx          # EDIT: drop `login()`; add `signIn()` = redirect to auth.
│
├── components/
│   ├── redeem-form.tsx           # DELETED
│   └── app-shell/                # UNCHANGED (logout stays; no password/link entries)
│
└── lib/
    ├── api/
    │   ├── client.ts             # EDIT: same-origin baseURL; AccessTokenResponse type
    │   ├── endpoints.ts          # EDIT: remove login/redeem; token endpoint = server-only
    │   ├── types.ts              # EDIT: rename TokenPairResponse→AccessTokenResponse
    │   │                         #   (+audience); remove LoginRequest, RedeemRequest
    │   └── auth.ts               # EDIT: remove login()/redeem(); keep logout/fetchMe/refresh
    ├── auth/
    │   └── sign-in.ts            # NEW: build auth. sign-in URL + sanitize return path
    ├── server/
    │   └── auth-exchange.ts      # NEW (server-only): POST /api/web-auth/token with secret,
    │                             #   parse mcweb_cp_refresh Set-Cookie for relay
    └── config.ts                 # EDIT: same-origin API base; add auth./client env;
                                  #   remove PASSWORD_MIN_LENGTH
```

**Structure Decision**: Keep the established single-project Next.js App Router
layout and the centralized `src/lib/api/*` layering. Introduce exactly one new
server-side concern — the BFF token exchange — isolated under `src/lib/server/`
and reached only from the `auth/callback` Route Handler. The sign-in redirect is
a Route Handler at `login/route.ts` (replacing the deleted login page). All
browser data traffic remains same-origin `/api/*` through the existing Axios
client; no component reaches around the API layer.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|--------------------------------------|
| Server-side exchange module (`src/lib/server/auth-exchange.ts`) bypasses the centralized browser Axios instance (Principle IV) | The `POST /api/web-auth/token` exchange requires the CP client secret and MUST run server-side; the Axios client is browser-scoped, attaches the in-memory bearer, and would expose the secret if reused in the bundle. A dedicated server-only module keeps the secret out of the client and the two runtimes cleanly separated. | Doing the exchange from the browser Axios client would leak the client secret into the bundle — a direct violation of Principle III (non-negotiable). Routing the secret through the shared client is therefore not viable. |
