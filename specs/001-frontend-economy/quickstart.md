# Quickstart & Verification: Economy Web Interface

**Feature**: `001-frontend-economy`

## Prerequisites
- `mc-platform-backend` running locally at `http://localhost:8080` (default), with the economy
  endpoints and — for the player tab history — the **new** `GET /api/web/economy/players/{uuid}/history`
  (see OVP-001). A logged-in web account holding `permission.economy.read`.
- Frontend env: `NEXT_PUBLIC_API_BASE_URL` pointing at the backend; CORS allowed-origin includes the
  frontend origin (`mcplatform.webauth.cors.allowed-origin`, default `http://localhost:3000`).

## Run
```bash
npm install                 # picks up @microsoft/fetch-event-source (+ vitest if added)
npm run dev                 # Next.js dev server on :3000
# quality gate:
npm run typecheck && npm run lint && npm run build
# recommended tests (once added):
npx vitest run
```

## End-to-end verification (maps to Success Criteria)
1. **Player tab (US1)** — open a player page → **Economy** tab. Confirm balances render with correct
   precision and symbol/name fallback; history pages via "load more" (50/page) with no gaps/dupes;
   currency/type filters apply (SC-001/002/003).
2. **Live update (SC-004)** — with the tab open, trigger a balance change in-game/backend; confirm it
   appears ≤ 5s without refresh; kill the stream and confirm auto-reconnect + recovery via re-fetch.
3. **Server page (US2)** — open `/economy`. Confirm newest-first feed with player names and transfer
   counterparties inline (no extra call, SC-005); currency/type/source filters work; ticker updates
   live; row click → detail (SC-004/005).
4. **Detail & lookup (US3)** — open a SINGLE (1 leg) and a TRANSFER (2 legs); confirm both names +
   direction; search a valid ID → detail; unknown ID → clean not-found (SC-007); confirm a broken
   1-leg transfer renders without crashing; metadata shown when parseable.
5. **Auth/permission (SC-008)** — with an expired token, confirm silent refresh; with an account
   lacking `permission.economy.read`, confirm the `/economy` nav entry is hidden and direct access
   shows the "no permission" state (not an error wall).
6. **Edge cases (SC-006)** — empty player (empty, intact UI), `symbol: null`, missing `playerName`,
   very large amount (guard renders exactly / flags rather than mis-rounding).

## Notes
- If the new player-history web endpoint is unavailable, the player tab ships balances + live SSE and
  the history list is deferred (documented fallback). Do **not** call the ungated `/api/players/...`
  path from the web UI.
