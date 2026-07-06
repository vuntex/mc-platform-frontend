# Phase 1 Data Model: CP Central Auth Consumer

This feature is auth-substrate only; "entities" are the wire DTOs and the
client/session state shapes, not persisted domain records.

## Wire DTOs (`src/lib/api/types.ts`)

### AccessTokenResponse  *(replaces `TokenPairResponse`)*
Returned by `POST /api/web-auth/token` (server-side exchange) and
`POST /api/web-auth/session/refresh`.

| Field | Type | Notes |
|-------|------|-------|
| `accessToken` | `string` | HS256 JWT, `aud:"staff"`. Held in memory only. |
| `accessExpiresAtEpochMilli` | `number` | Epoch **millis** (absolute), not `expiresIn`. |
| `audience` | `string` | `"staff"` for the CP. New field vs. old DTO. |
| `refreshExpiresAtEpochMilli` | `number` | Epoch millis; informational (cookie is authoritative). |

Refresh token is **never** in the body — only in the `mcweb_cp_refresh` cookie.

### TokenExchangeRequest  *(new, server-side only)*
Body for `POST /api/web-auth/token`. Constructed in `src/lib/server/auth-exchange.ts`.

| Field | Type | Notes |
|-------|------|-------|
| `code` | `string` | Single-use authorization code from the auth. redirect. |
| `clientId` | `string` | `CP_CLIENT_ID` (server env). |
| `clientSecret` | `string` | `CP_CLIENT_SECRET` (server env; never bundled). |

### MeResponse  *(unchanged)*
`{ uuid: string; name: string | null; permissions: string[]; primaryRole: PrimaryRole }`
— `GET /api/web/me` (requires `aud:"staff"`). Display + UX gating only.

### Removed DTOs
- `LoginRequest` — login now happens at auth.
- `RedeemRequest` — redeem (set/reset password) now happens at auth.

## Client session state (unchanged shape)

### In-memory access token (`src/lib/api/token-store.ts`)
Single nullable string + subscribers. Cleared on refresh failure. **Not** persisted.

### Auth lifecycle (`AuthContext`)
`status: "loading" | "authenticated" | "unauthenticated"`, `me: MeResponse | null`,
`can(permission)`. Transitions unchanged; only the entry action changes:
`login(username,password)` is removed and replaced by `signIn(returnPath)` which
performs the full-page redirect to auth.

## Cookies

### `mcweb_cp_refresh` (backend-minted, CP-relayed)
| Attribute | Value |
|-----------|-------|
| Scope | Host-only `cp.` (no `Domain`) |
| Flags | `HttpOnly; Secure; SameSite=Strict` |
| Path | `/api/web-auth/session` |
| TTL | Backend default (30 days) |
| Contents | Opaque refresh token, scope `cp` |

### `cp_post_login_redirect` (CP-owned, transient)
| Attribute | Value |
|-----------|-------|
| Flags | `HttpOnly; Secure; SameSite=Lax` (Lax so it survives the cross-site return) |
| Path | `/` |
| TTL | ~10 minutes |
| Contents | Sanitized internal return path; cleared by `/auth/callback` |

## State transitions (sign-in)

```text
unauthenticated
  → (hit protected route / open /login)
  → /login route: set cp_post_login_redirect; 302 → auth. sign-in
  → auth. confirms identity, 302 back → /auth/callback?code=…
  → BFF exchange POST /api/web-auth/token:
       200            → relay mcweb_cp_refresh; 302 → return path
                        → app boot: silent refresh → access token → /me → authenticated
       403 staff_gate → 302 → /no-access            (no cookie, no session)
       410/401/none   → 302 → recoverable error / retry sign-in
```

## Validation rules

- **Return path**: must be a single-slash-leading internal relative path; reject
  `//`, `/\`, scheme/authority; fallback `/dashboard` (open-redirect guard, FR-015).
- **Code presence**: absent/empty → treated as failed return (no exchange).
- **Exchange status mapping**: exactly as in the state diagram; only `200` sets a cookie.
