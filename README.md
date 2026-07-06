# MC Platform Frontend — Slice 1: Auth/Session

Next.js (App Router, TS) + Tailwind + shadcn/ui + Axios. This slice is **only**
the auth/session foundation. Rank-management UI is Slice 2 and hangs inside the
protected shell at `src/app/(protected)/`.

## Setup

The CP runs behind a local reverse proxy (Caddy) so it talks to its backend
**same-origin** via `/api` — identical cookie/redirect behavior to production.

```bash
# 1. Hosts (macOS, use .test — NOT .local, which collides with mDNS):
#    sudo sh -c 'printf "127.0.0.1 auth.xenoria.test\n127.0.0.1 cp.xenoria.test\n127.0.0.1 casino.xenoria.test\n" >> /etc/hosts'
# 2. Env:
cp .env.example .env.local   # leave NEXT_PUBLIC_API_BASE_URL EMPTY (same-origin)
# 3. Reverse proxy (terminates HTTPS, routes /api/* -> backend, else -> Next):
caddy run                    # uses ./Caddyfile
# 4. App (binds :3001):
npm install
npm run dev
# Open https://cp.xenoria.test
```

`NEXT_PUBLIC_API_BASE_URL` is intentionally **empty**: the browser calls
same-origin `/api/*`, which the proxy routes to the backend, so the
`mcweb_cp_refresh` cookie is first-party and host-only to `cp.`. Server-only vars
(`AUTH_BASE_URL`, `CP_BACKEND_ORIGIN`, `CP_CLIENT_ID`, `CP_CLIENT_SECRET`,
`CP_REDIRECT_URI`) power the sign-in redirect and the server-side code exchange;
they are never shipped to the browser. See `specs/002-cp-central-auth/quickstart.md`.

## Backend contract (fixed — verified against the Spring service)

| Call    | Endpoint                            | Auth                          | Notes |
|---------|-------------------------------------|-------------------------------|-------|
| Token exchange | `POST /api/web-auth/token`   | client id + secret in body    | **server-side only** (BFF, `lib/server/auth-exchange.ts`) — trades the auth. authorization code for an `aud:"staff"` token; sets the host-only `mcweb_cp_refresh` cookie. `403` = staff-gate denied, `410` = code invalid/expired, `401` = client invalid. |
| Refresh | `POST /api/web-auth/session/refresh`| httpOnly cookie + `X-Refresh` | `AccessTokenResponse` + rotated cookie |
| Logout  | `POST /api/web-auth/session/logout` | httpOnly cookie + `X-Refresh` | 204, idempotent |
| Me      | `GET /api/web/me`                   | Bearer access token           | `{ uuid, name }` — display only |

Sign-in is a browser redirect to auth. (`AUTH_BASE_URL/login?clientId=&redirectUri=`),
not an API call. There is no CP login/redeem/password endpoint anymore — those
flows live in auth.

### Decisions baked in

- **Access token in memory only** (`lib/api/token-store.ts`), never web storage —
  consistent with the backend keeping the refresh token out of JS (httpOnly).
- **`X-Refresh` value is irrelevant** — the backend only checks it is present and
  non-empty. CSRF safety comes from custom-header-forces-preflight + Origin
  allow-list + SameSite=Strict. We send a constant `"web"`.
- **No CP login form** — the `/login` Route Handler stashes the sanitized return
  path in a short-lived first-party cookie and redirects to auth.; `/auth/callback`
  performs the server-side code exchange and re-emits `mcweb_cp_refresh` as a
  host-only (`SameSite=Strict; Path=/api/web-auth/session`; no `Domain`) cookie.
  A non-staff user (backend refuses the `aud:"staff"` token) lands on `/no-access`.
- **Identity from `/me`**, not from decoding the JWT.

## Architecture

- `lib/api/endpoints.ts` — the one place URLs are defined.
- `lib/api/client.ts` — the one Axios instance. Request interceptor attaches the
  bearer (except cookie-auth calls); response interceptor does **single-flight**
  refresh-on-401-then-retry, with loop guards (`skipAuthRefresh`, `_retried`).
- `lib/api/auth.ts` — typed service wrappers (`logout/fetchMe`, re-exports `refreshSession`).
- `auth/auth-context.tsx` — owns auth state; runs the **silent refresh on app
  start** so a reload re-derives the session from the surviving cookie without
  flashing the login page.
- `app/(protected)/` — client-side guarded shell + placeholder `/dashboard`.

## Not in Slice 1

Full design system/navigation, SSR data fetching. The client base is reused as-is
by Slice 2.

# Slice 2 — Rank/Permission Management

Lives at `/permissions` inside the protected shell (tabs: **Rollen** / **Spieler-Grants**).
Reuses the Slice-1 axios layer unchanged — the bearer token, single-flight refresh
and 401 handling are inherited; this slice adds no auth logic.

## Backend contract (verified against `WebPermissionController`)

All under `/api/web/permission` unless noted. Mutations return the updated resource
(`RoleResponse` / `PlayerPermissionsResponse`) — local state is updated from the
response, never blind-refetched. `actor`/`issued_by` is never sent (taken from the JWT).

| Operation | Endpoint |
|---|---|
| List roles | `GET /roles` |
| Create / Update / Delete role | `POST /roles` · `PUT /roles/{id}` · `DELETE /roles/{id}` (204) |
| Add / Remove role permission | `POST` / `DELETE /roles/{id}/permissions` body `{permission}` → `RoleResponse` |
| Player search | `GET /api/web/players/search?name=&limit=` → `PlayerSummary[]` (200 [] is normal) |
| Effective | `GET /players/{uuid}/effective` → `PlayerPermissionsResponse` |
| Grant / Revoke role | `POST /players/{uuid}/roles` · `DELETE /players/{uuid}/roles/{roleId}?reason=` |
| Grant / Revoke permission | `POST` / `DELETE /players/{uuid}/permissions` (revoke body `{permission, reason}`) |

### Decisions baked in

- **`ActiveGrant` carries no roleId** (`{label, expiresAtEpochMilli, issuedBy, reason}`).
  For rank revokes, the `label` (role name) is resolved to a `roleId` via the loaded
  role list; if it can't be resolved, the revoke button is disabled with a tooltip
  rather than guessing.
- **Colours are Adventure-hex** (`&#RRGGBB` / `<#RRGGBB>`) — validated text field +
  swatch + native picker (`src/lib/color.ts`).
- **Expiry**: input is a duration → `expiresInSeconds` (`src/components/permissions/expiry-field.tsx`);
  display is an instant → `expiresAtEpochMilli` with relative remaining (`src/lib/expiry.ts`).
  null = permanent in both directions.
- **403 = friendly "keine Berechtigung"** state, not a load error. 401 stays with the
  Slice-1 layer. Read gate is `permission.read`.
- **`GET /api/web/me` now returns `permissions[]`** → exposed as `auth.can(node)` for
  optional button gating; the exact write-node names weren't specified, so buttons are
  shown and 403 is the authoritative guard.
- **`isDefault` roles can't be deleted** — the button is locked with a tooltip (the
  backend also rejects with 409, surfaced verbatim if ever reached).

## Structure

- `lib/api/permission.ts` — typed service over the central axios instance.
- `lib/api/types.ts` — DTOs (exact backend field names).
- `components/permissions/*` — panels, dialogs, sheet, search combobox, field helpers.
- `app/(protected)/permissions/page.tsx` — loads roles once, shares them across both tabs.

## Not in Slice 2

SSE/live push (refetch only), display-icon image rendering, bulk operations,
weight drag&drop, audit-log viewer.
