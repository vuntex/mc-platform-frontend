# Phase 0 Research: Economy Web Interface

**Feature**: `001-frontend-economy` | **Date**: 2026-07-01

This resolves the spec's Open Verification Points and the technology/pattern unknowns, verified
against the authoritative reference (`../../../mc-platform-backend/ECO_API.md`), the real Spring
backend (`mc-platform-backend`), and the existing frontend foundation. Per constitution Principle I,
nothing here is assumed — each contract fact is grounded in code or the reference.

---

## R1 — OVP-001: Player history path & auth regime

- **Decision**: The player Economy tab's history will consume a **new JWT-secured web endpoint**
  `GET /api/web/economy/players/{uuid}/history`, gated by `permission.economy.read` and returning
  `EconomyHistoryResponse` (with `player` set). This is a **backend addition** (mirror of the
  existing ungated path). The frontend economy client targets only `/api/web/economy/**`.
- **Rationale**: Verified there is **no** web-namespace player-history endpoint today. The only
  player-history endpoint is `GET /api/players/{uuid}/economy/history`
  (`api-rest/.../EconomyHistoryController.java`), which has **no JWT and no permission check**. Using
  it from the web UI would create a mixed auth regime and leave the player history **ungated
  server-side** — unacceptable for a security-conscious console (constitution Principle III). A
  mirrored web endpoint keeps one consistent, permission-gated auth regime for the whole tab
  (balances + history + SSE).
- **Alternatives considered**:
  - *Use the existing ungated path as-is* — no backend change, but server-side-ungated history and
    two auth regimes in one tab. Rejected on security/consistency grounds.
  - *Defer the history list this slice* (balances + SSE only) — viable fallback if the backend
    endpoint slips; kept as a scope lever, not the plan of record.
- **Cross-repo dependency**: The player-tab history story (US1 acceptance #3/#4 for history) is
  blocked until the mirrored endpoint exists. Balances + live SSE do not depend on it.

## R2 — OVP-002: Permission node

- **Decision**: Gate **both** the player tab and the server-wide page in the UI by the single node
  `permission.economy.read`. No two-tier model this slice.
- **Rationale**: Verified a single constant `EconomyPermissions.READ = "permission.economy.read"`
  (`application/.../economy/EconomyPermissions.java`) is enforced by every economy controller
  (balances, server history, transaction detail, SSE) via
  `PermissionResolver.hasPermission(actor, "permission.economy.read")` → 403 `permission_denied`.
  There is **no** elevated node. Backend is authoritative (Principle I); the UI mirrors it.
- **Future**: A richer permission list is anticipated (user to provide). When it lands, revisit
  FR-022 and split gating accordingly. Until then, do not build client-only "elevated" gating the
  backend won't enforce.
- **Alternatives considered**: *Two-tier now* — requires a backend node + enforcement that does not
  exist; would leave the server page only client-gated. Rejected.

## R3 — SSE transport (Bearer over EventSource limitation)

- **Decision**: Use **fetch-based SSE** via `@microsoft/fetch-event-source`, setting
  `Authorization: Bearer <token>` from `getAccessToken()` (token-store). On a stream `401`, trigger
  the existing single-flight refresh, then reconnect with the new token. No cookie-bridge, no second
  networking stack.
- **Rationale**: The browser's native `EventSource` cannot send custom headers; the economy stream
  requires a Bearer header (ECO_API §SSE). `@microsoft/fetch-event-source` supports headers,
  `onopen`/`onmessage`/`onerror`, `AbortController` cleanup, and custom retry — matching the memory
  token + single-flight-refresh model already in `client.ts`. This satisfies FR-020 (no parallel
  path: it reuses the same token source and refresh function).
- **Alternatives considered**: native `EventSource` + cookie/proxy token bridge (rejected: bypasses
  the memory-token model, adds a hack); polling instead of SSE (rejected: misses the live-update
  requirement / SC-004).
- **New dependency**: `@microsoft/fetch-event-source` (small, no transitive bloat).

## R4 — Reconnect, staleness & missed events

- **Decision**: On disconnect, reconnect with backoff; on reconnect, **re-fetch** the current view
  via the read endpoints (balances / history) to recover missed activity (no SSE replay exists).
  Apply a **staleness filter**: track the latest `version` (= `sequenceNo`) per `(playerUuid,
  currencyCode)` and **drop** any frame whose `version` ≤ the last applied version.
- **Rationale**: ECO_API states there is no event replay; frames carry `version` for ordering. This
  mirrors the plugin's own logic and satisfies FR-017/FR-018 and the out-of-order edge case.
- **Alternatives considered**: trusting arrival order (rejected: out-of-order frames would roll
  balances backward).

## R5 — Player-name resolution for SSE frames

- **Decision**: Maintain a client-side **UUID→name cache**, seeded from history/detail responses
  (which carry `playerName`) and lazily filled for unknown UUIDs via the existing player-search/me
  surface. SSE frames (no name) render via this cache with a UUID-shortening fallback.
- **Rationale**: ECO_API: SSE frames carry only `playerUuid`. Re-fetching a name per frame is
  wasteful; a cache satisfies FR-016 and the "missing playerName" edge case.

## R6 — Money type: `number` vs `bigint`/string (BIGINT edge case)

- **Decision**: Use **`number`** for all amount fields — 1:1 with the authoritative TS types in
  ECO_API §4 (do not re-invent). Centralize display in a `formatAmount(units, decimalPlaces)` util
  (ported from ECO_API) plus a `de-DE` grouping formatter. Add a **guard**: if a value's magnitude
  is ≥ `Number.MAX_SAFE_INTEGER`, render it via a non-lossy path (format from the raw string token)
  and surface it visibly rather than silently mis-rounding.
- **Rationale**: Amounts are backend `long` in smallest units. Axios' default `JSON.parse` already
  coerces JSON numbers to JS `number`, so precision beyond 2^53 is lost **before** app code runs —
  meaning true exactness would require a custom `transformResponse` JSON parser yielding `bigint`/
  string for money fields. For a Minecraft economy, per-transaction/balance smallest-unit values
  reaching ~9.0×10^15 are implausible, so `number` is the pragmatic, contract-matching choice, with
  the guard covering FR-015's "display exactly" intent at the boundary.
- **Open follow-up (edge case)**: Confirm with backend whether realistic values can approach 2^53.
  If yes → switch economy responses to a scoped `transformResponse` that parses money fields as
  `bigint`/string and adapt `formatAmount`. Tracked as an open edge case (see plan §Open Edge Cases).
- **Alternatives considered**: `bigint`/string everywhere now (rejected: diverges from the
  authoritative types and complicates every consumer for a case that likely never occurs).

## R7 — Data-fetching pattern & keyset pagination

- **Decision**: Follow the existing **custom-hook** pattern (no SWR/React Query). New hooks mirror
  `use-roles.ts`: a `status: "loading" | "ready" | "forbidden" | "error"` state machine (403 →
  `forbidden`, not `error`), `reload()`, and typed data. Keyset "load more" is held in hook state:
  keep `entries[]`, `nextCursor`, `loadingMore`; "load more" calls with `before=nextCursor` and
  appends. Filters (currency/type/source) reset the list and cursor.
- **Rationale**: Matches project convention (frontend agent confirmed `use-roles`, `use-player-search`
  patterns; no pagination helper exists yet). Reuses `describeApiError`, `isForbidden`, `getStatus`
  from `errors.ts`. Satisfies FR-002/FR-003/FR-005/FR-006 and the "no gaps/dupes" success criterion.
- **Alternatives considered**: introduce React Query (rejected: new dependency + pattern divergence,
  constitution Principle IV/consistency).

## R8 — Merging SSE updates into paginated state

- **Decision**: SSE updates the **balances** view directly (upsert per `(player,currency)` using the
  frame's `balance`, gated by the staleness filter). For **lists** (player history / server feed),
  prepend the new entry to the in-memory top of the list **without** touching `nextCursor` or already
  loaded pages; de-dupe by `sequenceNo`/`transactionId`. The keyset cursor only ever moves via
  "load more".
- **Rationale**: Keeps live inserts from corrupting the pagination window (an explicit open edge
  case in the prompt). Balances are a map keyed by currency → safe to overwrite with latest version.

## R9 — Reused frontend building blocks (no duplication — Principle IV)

Confirmed canonical implementations to reuse (do NOT recreate):

| Concern | Reuse | Path |
|---|---|---|
| HTTP | `api` axios instance (+ bearer/401 refresh) | `src/lib/api/client.ts` |
| Token (out-of-React) | `getAccessToken`, `subscribe` | `src/lib/api/token-store.ts` |
| Endpoint registry | add `economy` group | `src/lib/api/endpoints.ts` |
| Errors | `getStatus`, `getErrorCode`, `isForbidden`, `describeApiError` | `src/lib/api/errors.ts` |
| Config | `API_BASE_URL`, `PERMISSION_READ`, `LOGIN_ROUTE` | `src/lib/config.ts` |
| Fetch pattern | `use-roles` status-machine hook | `src/hooks/use-roles.ts` |
| Table | `Table*` primitives | `src/components/ui/table.tsx` |
| Filters | `Select*` | `src/components/ui/select.tsx` |
| Tabs | `Tabs*` (player page already has a disabled `economy` tab) | `src/components/ui/tabs.tsx`, `src/app/(protected)/players/[uuid]/page.tsx` |
| Detail modal / states | `Dialog*`, `Alert*`, `Badge`, `Tooltip*`, `Card*` | `src/components/ui/*` |
| Protected routing | `(protected)` group + guard | `src/app/(protected)/layout.tsx` |
| Nav gating | `NAV_ITEMS` with `permission` + `useAuth().can()` | `src/components/app-shell/nav-items.ts` |

## R10 — Test approach (constitution: gate = typecheck+lint+build; tests recommended)

- **Decision**: Introduce **Vitest + Testing Library** scoped to this feature's high-risk pure logic
  and a few components (money formatting, staleness filter, name cache; table paginate/filter,
  detail SINGLE/TRANSFER + 1-leg, 403/404 UI; SSE client reconnect+staleness against a mock stream).
  These run green as part of DoD, but the **mandatory** gate remains `typecheck + lint + build`.
- **Rationale**: The repo has no test framework (confirmed). Constitution treats tests as
  recommended-where-valuable; money math and staleness are exactly that. Adding a light runner for
  pure functions is proportionate and does not change the mandatory gate.
- **Alternatives considered**: no tests (rejected for money/staleness risk); full E2E/Playwright now
  (deferred: heavier than this slice warrants).
