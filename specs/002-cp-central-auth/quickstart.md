# Quickstart: CP Central Auth — Local Development (macOS)

Goal: run the CP so its cookie/redirect behavior is **identical to production** —
same-origin `/api`, a first-party host-only refresh cookie on `cp.`, and a
deliberate cross-site `auth. → cp.` redirect that only carries the authorization
code. This uses `.test` hostnames (NOT `.local`, which collides with mDNS).

## 1. Hosts entries

Add to `/etc/hosts` (`sudo`):

```text
127.0.0.1 auth.xenoria.test
127.0.0.1 cp.xenoria.test
127.0.0.1 casino.xenoria.test
```

## 2. Caddy (HTTPS termination + per-subdomain routing)

`Caddyfile` (uses `local_certs` for trusted local HTTPS):

```caddyfile
{
    local_certs
}

cp.xenoria.test {
    handle /api/* {
        reverse_proxy localhost:8080      # Spring backend
    }
    handle {
        reverse_proxy localhost:3001      # CP Next dev server
    }
}

auth.xenoria.test {
    handle /api/* {
        reverse_proxy localhost:8080
    }
    handle {
        reverse_proxy localhost:3000      # auth. frontend
    }
}

casino.xenoria.test {
    handle /api/* {
        reverse_proxy localhost:8080
    }
    handle {
        reverse_proxy localhost:3002      # casino. (later)
    }
}
```

Run: `caddy run` (or `caddy start`). Trust the local CA on first run if prompted.

## 3. CP dev server on port 3001

`package.json` scripts bind 3001:

```json
"dev": "next dev -p 3001",
"start": "next start -p 3001"
```

## 4. Environment (`.env.local`)

```bash
# Same-origin API base (empty = relative /api via Caddy). MUST be empty in this model.
NEXT_PUBLIC_API_BASE_URL=

# --- server-only (NEVER prefixed NEXT_PUBLIC_; never shipped to the browser) ---
# auth. sign-in origin the CP redirects the browser to.
AUTH_BASE_URL=https://auth.xenoria.test
# Backend origin the BFF calls server-to-server for the code exchange.
CP_BACKEND_ORIGIN=http://localhost:8080
# Static consumer registry credentials (must match mcplatform.webauth.clients on the backend).
CP_CLIENT_ID=cp
CP_CLIENT_SECRET=<dev-secret-from-backend-config>
# Allow-listed callback (must be in the backend's redirect-uri allowlist).
CP_REDIRECT_URI=https://cp.xenoria.test/auth/callback
```

> `CP_CLIENT_SECRET` is server-only — it must never appear in the client bundle.
> Verify after build: `grep -r "$CP_CLIENT_SECRET" .next` returns nothing.

## 5. Backend expectations (fixed, not changed here)

The Spring backend (`mcplatform.webauth`) must have `cp` registered in its static
consumer registry with: `clientId=cp`, the matching `secret`, `audience=staff`,
`scope=cp`, and `https://cp.xenoria.test/auth/callback` in its redirect-uri
allow-list. CORS `allowed-origins` must include the `cp.` origin. These live in
backend config — confirm, don't invent (`WEB_API.md`).

## 6. Run order

1. Backend on `:8080`.
2. `caddy run`.
3. auth. frontend on `:3000` (separate repo/app).
4. CP: `npm run dev` (→ `:3001`).
5. Open `https://cp.xenoria.test` → redirected to `https://auth.xenoria.test/login`.

## 7. Manual verification (maps to SC-001…SC-008)

- **SC-001**: Open CP → land on auth. → confirm identity as a **staff** user →
  returned to CP → land on `/dashboard` authenticated. No CP login form appears.
- **SC-002**: Repeat as a **non-staff** identity → CP shows `/no-access`; DevTools
  → Application → Cookies for `cp.xenoria.test` shows **no** `mcweb_cp_refresh`.
- **SC-003**: While authenticated, reload → stays authenticated, no auth. redirect,
  no login flash (boot silent refresh).
- **SC-004**: Let the short-lived access expire (or clear the in-memory token) →
  next action transparently refreshes; no re-auth.
- **SC-005**: There is no reachable login form, MC↔web-linking UI, or
  password/redeem page (`/account/*` 404s).
- **SC-006**: The `mcweb_cp_refresh` cookie is **host-only** on `cp.xenoria.test`
  (no `Domain`, not visible to `auth.`/`casino.`).
- **SC-007**: Roles, players, punishments, economy pages work unchanged.
- **SC-008**: Whole flow works locally with the same cookie/redirect behavior as
  prod (same-origin `/api`, first-party cookie, cross-site auth→cp redirect).

## 8. Quality gates

```bash
npm run typecheck   # tsc --noEmit → 0 errors
npm run lint        # next lint → no errors
npm run build       # next build succeeds
```

## 9. Release ordering (gating)

Per spec Clarification Q3 / FR-010: this branch removes the CP-owned auth/linking/
password UI. It must be **merged/deployed only after auth. provides those flows in
production**. This is a release-sequencing precondition, not a runtime flag.
