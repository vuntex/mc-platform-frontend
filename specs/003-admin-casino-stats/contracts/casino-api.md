# Casino Admin-Stats API Contract (consumed)

Source of truth: `mc-platform-backend/docs/WEB_API.md` § "Casino-Stats (Admin, Slice 012)" — `/api/web/casino/stats/**`. Read-only aggregation model over existing casino data (derived from `economy_event` + game audit; **no second source of truth**). All figures traceable to these responses; the CP computes nothing.

**Common auth (all endpoints)**: Access JWT with `aud:"staff"` (chain matcher `/api/web/**`, checked before any node) **plus** `permission.casino.stats` via the PermissionResolver.

| Condition | Result |
|---|---|
| No / invalid / audience-less token | **401** (handled by the central client's refresh/re-auth) |
| Valid staff token, missing `permission.casino.stats` | **403** → friendly `forbidden` state (`isForbidden`) |
| Valid + node present | **200** with the response DTO |

**Units**: money/counters BIGINT; RTP & hit rate in bps; multipliers in hundredths; times epoch-millis; `null` = not computable.

---

## GET `/api/web/casino/stats/server`

Server-wide aggregate. No path/query params.

- **Response 200**: `ServerCasinoStatsResponse` `{ global: ServerStatsBlock, perGame: ServerGameStatsBlock[] }`.
- **Endpoint constant**: `API_ENDPOINTS.casino.server = "/api/web/casino/stats/server"`.
- **Client fn**: `getServerCasinoStats(): Promise<ServerCasinoStatsResponse>`.
- **Consumed by**: `/economy/casino` page (summary cards, RTP table, popularity, biggest wins, anomalies).

## GET `/api/web/casino/stats/players/{uuid}`

Per-player aggregate for **any** player (support/moderation), admin view.

- **Path param**: `uuid` — target player.
- **Response 200**: `AdminPlayerCasinoStatsResponse` `{ player, total: AdminStatsBlock, perGame: AdminGameStatsBlock[], anomalyFlag }`. A player with no activity returns zeroes / null times (still 200, not 404).
- **Endpoint constant**: `API_ENDPOINTS.casino.playerStats = (uuid) => \`/api/web/casino/stats/players/${uuid}\``.
- **Client fn**: `getPlayerCasinoStats(uuid: string): Promise<AdminPlayerCasinoStatsResponse>`.
- **Consumed by**: the "Casino" tab on `players/[uuid]`.
- **Note**: admin-only nudge/analysis metrics (streaks etc.) appear **only** here, never on the player surface (`/api/casino/stats/me`). Today only `anomalyFlag` is defined.

## POST `/api/web/casino/stats/rebuild` — OUT OF SCOPE

Triggers a projection replay (watermark 0 + rebuild) → `RebuildResultResponse { lastSequenceNo, rowsRebuilt }`. A backend maintenance operation; **not surfaced** by this feature (read-only consumer). Listed only so the contract is complete.

---

## Derivation reference (for display, not computation)

- Real RTP (bps) = `payout*10000/handle`, `null` when `handle=0`.
- Target RTP: Slots from `slot_model`; Crash from `10000 − casino.crash.house_edge_bps`.
- Tolerance: `slot_model.rtp_tolerance_bps` (Slots) / `casino.stats.crash_rtp_tolerance_bps` (Crash).
- `rtpDeviationFlagged` = `|real − target| > tolerance` → drives the "in tolerance / out of band" indicator.
- Per-player `anomalyFlag` = `|net| > casino.stats.anomaly_net_threshold`.
- House profit / chip sink-source = `handle − payout` (positive = sink, negative = source). Same underlying figure shown both ways on the server page.
