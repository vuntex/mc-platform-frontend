# Economy API Contract (frontend consumption)

**Source of truth**: `../../../../mc-platform-backend/ECO_API.md` + verified backend controllers.
All endpoints under `/api/web/economy/**` are behind the JWT chain and gated by the single
permission node **`permission.economy.read`**. Base URL from `API_BASE_URL` (`src/lib/config.ts`).

Auth is handled by the existing `api` axios instance (Bearer attach + single-flight 401 refresh).
Money is BIGINT in the smallest unit; format with `formatAmount(units, decimalPlaces)`.

Common errors: `401` (no/invalid token — no body; handled by interceptor → refresh/login),
`403 {"error":"permission_denied"}` (→ "no permission" state), `400 {"error":"bad_request"}`
(invalid `type` / non-positive `limit`), `404 {"error":"economy_transaction_not_found"}` (unknown
transaction). Error body shape: `{ error?: string; message?: string }` (use `getErrorCode`).

---

## 1. Player balances
`GET /api/web/economy/players/{uuid}/balances`
- Path: `uuid` = player UUID. Query: none.
- 200 → `PlayerBalancesResponse`. Unknown player → 200 with empty `balances` (never 404).
- Errors: 401, 403.

## 2. Server-wide history
`GET /api/web/economy/history?currency&type&source&before&limit`
- Query (all optional): `currency` (code), `type` (`EconomyEventType`; invalid → 400),
  `source` (free-form), `before` (keyset cursor = previous `nextCursor`), `limit` (default **50**,
  max **200**, ≤0 → 400).
- 200 → `EconomyHistoryResponse` with `player: null`, newest-first (`sequenceNo` desc).
  `nextCursor: null` = last page. Gap/overlap-free.
- Errors: 401, 403, 400.

## 3. Player history — **NEW web endpoint (backend addition, per OVP-001 decision)**
`GET /api/web/economy/players/{uuid}/history?currency&type&before&limit`
- **Status**: to be added in the backend as a JWT-secured mirror of the existing ungated
  `GET /api/players/{uuid}/economy/history`. Same DTO, same query params (no `source`), gated by
  `permission.economy.read`.
- 200 → `EconomyHistoryResponse` with `player` = the queried UUID. Unknown player → 200 empty list.
- Errors: 401, 403, 400.
- **Frontend contract assumption**: the client codes against this web path. If the backend endpoint
  is not yet available, the player-tab history story is blocked (fallback: ship balances + SSE only).
  The frontend MUST NOT call the ungated `/api/players/...` path (mixed auth regime, Principle III).

## 4. Transaction detail
`GET /api/web/economy/transactions/{transactionId}`
- Path: `transactionId` = business UUID. Query: none.
- 200 → `TransactionDetailResponse`. `kind: SINGLE` → 1 leg; `kind: TRANSFER` → 2 legs (may be 1 if
  the counter-leg is inconsistently absent — render cleanly, not an error). `metadata` = raw JSONB
  string or null.
- Errors: 401, 403, 404 (`economy_transaction_not_found` → not-found UI).

## 5. SSE live stream
`GET /api/web/economy/stream` (all) and `GET /api/web/economy/stream?player={uuid}` (per-player)
- Header: `Accept: text/event-stream`, `Authorization: Bearer <token>`.
- Transport: **fetch-based SSE** (`@microsoft/fetch-event-source`) — native `EventSource` can't send
  the Bearer header. On 401 → single-flight refresh + reconnect. No event replay: on reconnect,
  re-fetch via #1/#2/#3.
- Each `data:` frame = one `BalanceStreamEvent` JSON. No `playerName` (resolve via name cache).
  Apply staleness filter on `version` per `(playerUuid, currencyCode)`.
- Errors: 401, 403.

---

### Endpoint registry addition (`src/lib/api/endpoints.ts`)
```ts
economy: {
  playerBalances: (uuid: string) => `/api/web/economy/players/${uuid}/balances`,
  playerHistory:  (uuid: string) => `/api/web/economy/players/${uuid}/history`, // NEW (OVP-001)
  history:        "/api/web/economy/history",
  transaction:    (id: string)   => `/api/web/economy/transactions/${id}`,
  stream:         "/api/web/economy/stream",
}
```
