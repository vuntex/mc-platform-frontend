# Contracts: CP Central Auth Consumer

Two layers: (A) **consumed backend endpoints** (verbatim from `WEB_API.md` —
source of truth, do not invent) and (B) **CP-internal routes** this feature adds.

---

## A. Consumed backend endpoints (AUTH-1)

### A1. `POST /api/web-auth/token` — code → staff token *(server-to-server only)*
- **Caller**: CP BFF (`src/lib/server/auth-exchange.ts`), never the browser.
- **Request**: `TokenExchangeRequest { code, clientId, clientSecret }`.
- **200**: `AccessTokenResponse { accessToken, accessExpiresAtEpochMilli, audience,
  refreshExpiresAtEpochMilli }` + `Set-Cookie: mcweb_cp_refresh=…`.
- **Errors**:
  - `401 consumer_client_invalid` — bad `clientId`/`clientSecret`.
  - `410 authorization_code_invalid` — unknown / expired / already-redeemed (single-use).
  - `403 staff_gate_denied` — identity has no active `teamRank` role → **no token**.
- **CP handling**: `200` → relay cookie + redirect to return path; `403` → `/no-access`;
  `410`/`401`/other → recoverable error (retry sign-in).

### A2. `POST /api/web-auth/session/refresh` — silent refresh *(browser, unchanged)*
- **Auth**: `mcweb_cp_refresh` cookie (same-origin) + header `X-Refresh` (presence).
- **Request**: no body. Scope derived from cookie name.
- **200**: `AccessTokenResponse` + **rotated** `mcweb_cp_refresh` cookie (same audience).
- **Errors**: `403` (missing `X-Refresh`) · `401 web_auth_refresh_invalid`
  (missing/invalid/expired **or scope mismatch**) · `401 web_auth_session_revoked` (reuse).
- **CP handling**: existing single-flight refresh; on failure → clear in-memory
  token → unauthenticated → sign-in redirect (no loop).

### A3. `POST /api/web-auth/session/logout` — logout *(browser, unchanged)*
- **Auth**: header `X-Refresh` (presence); cookie optional (idempotent).
- **204**: clears `mcweb_cp_refresh` (`Max-Age=0`). **403** if `X-Refresh` missing.

### A4. `GET /api/web/me` — identity *(browser, unchanged)*
- **Auth**: JWT with `aud:"staff"`.
- **200**: `MeResponse { uuid, name, permissions[], primaryRole }`.
- `name` may be `null`; `primaryRole` never null.

> **Not consumed by the CP anymore**: `POST /api/web-auth/login` (owned by auth.),
> `POST /api/web-auth/redeem` (owned by auth.), `POST /api/web-auth/password`
> (owned by auth.). Staff feature endpoints (`/api/web/permission/**`,
> `/api/web/players/**`, `/api/web/economy/**`, `/api/web/punishment/**`) are
> **unchanged** and still require `aud:"staff"`.

---

## B. CP-internal route contracts

### B1. `GET /login` — sign-in initiator *(Route Handler, replaces the login page)*
- **Query**: optional `redirect=<internal-path>` (from `ProtectedLayout`).
- **Behavior**:
  1. Sanitize `redirect` → internal relative path (fallback `/dashboard`).
  2. Set `cp_post_login_redirect` (HttpOnly, Secure, SameSite=Lax, Path=/, ~10 min).
  3. `302` → `${AUTH_BASE_URL}/login?clientId=${CP_CLIENT_ID}&redirectUri=${CP_REDIRECT_URI}`.
- **No** CP login form is rendered.

### B2. `GET /auth/callback` — BFF code exchange
- **Query**: `code` (authorization code from auth.). *(exact param name confirmed
  pre-implementation — see research R1/open item.)*
- **Behavior**:
  1. If `code` absent/empty → `302` → recoverable error / `/login`.
  2. Call A1 with `{ code, CP_CLIENT_ID, CP_CLIENT_SECRET }` via `CP_BACKEND_ORIGIN`.
  3. `200`: parse backend `Set-Cookie` for `mcweb_cp_refresh`; **re-emit** it on the
     response as `HttpOnly; Secure; SameSite=Strict; Path=/api/web-auth/session`
     (no `Domain`); read+clear `cp_post_login_redirect`; `302` → return path.
  4. `403 staff_gate_denied` → `302` → `/no-access` (no cookie).
  5. `410`/`401`/other → `302` → recoverable error (retry sign-in) (no cookie).
- **Never** returns the access token to the browser (minted later via A2 on boot).

### B3. `GET /no-access` — staff-gate refusal page *(shadcn UI)*
- Renders a clear "you don't have access to the CP" message and a **single**
  action: sign out + return through the sign-in entry (`/login`). Holds no session.

### B4. Cookie contract (summary)
| Cookie | Set by | Flags | Path | Purpose |
|--------|--------|-------|------|---------|
| `mcweb_cp_refresh` | backend, relayed by B2 | HttpOnly; Secure; SameSite=Strict; host-only | `/api/web-auth/session` | CP-scoped refresh (isolation) |
| `cp_post_login_redirect` | B1, cleared by B2 | HttpOnly; Secure; SameSite=Lax | `/` | preserve return path across cross-site hop |

---

## Contract test intent (verification checklist)

- Exchange `403 staff_gate_denied` ⇒ `/no-access`, and **no** `Set-Cookie` on the
  response.
- Exchange `200` ⇒ response carries a host-only `mcweb_cp_refresh` (no `Domain`),
  `SameSite=Strict`, `Path=/api/web-auth/session`, and 302s to the sanitized path.
- Missing/replayed code (`410`) ⇒ recoverable error, no cookie, no session.
- `/login` never renders a form; always 302s to `AUTH_BASE_URL` with the fixed,
  allow-listed `redirectUri`.
- Return path `//evil.com`, `https://evil.com`, `/\evil.com` ⇒ coerced to `/dashboard`.
- Boot after a successful callback ⇒ A2 refresh succeeds and identity loads (A4).
- Refresh failure ⇒ unauthenticated + redirect to `/login` with **no** redirect loop.
- Client bundle contains **no** `clientSecret` (grep the build output).
