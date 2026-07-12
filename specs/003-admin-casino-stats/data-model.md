# Phase 1 Data Model: Admin Casino Stats

Two families of models: **wire DTOs** (1:1 from the STATS-1 contract, see `contracts/casino-types.ts`) and **client-only view state**. The frontend never derives statistics — it maps wire fields to formatted display values.

## Wire DTOs (authoritative — from `WEB_API.md` Slice 012)

| Type | Key fields | Nullability / notes |
|---|---|---|
| `ServerCasinoStatsResponse` | `global: ServerStatsBlock`, `perGame: ServerGameStatsBlock[]` | — |
| `ServerStatsBlock` | `handle`, `totalPayout`, `houseProfit`, `plays`, `winningPlays`, `hitRateBps`, `uniquePlayers`, `realRtpBps` | `hitRateBps` null at `plays=0`; `realRtpBps` null at `handle=0`; money BIGINT |
| `ServerGameStatsBlock` | `game`, `stats`, `targetRtpBps`, `toleranceBps`, `rtpDeviationFlagged`, `highestCashoutMult`, `avgCashoutMult`, `bustCount`, `bestSpinWin` | Crash fields (cashout/bust) null for non-Crash; `bestSpinWin` null for non-Slots; target/tolerance null when N/A |
| `AdminPlayerCasinoStatsResponse` | `player`, `total: AdminStatsBlock`, `perGame: AdminGameStatsBlock[]`, `anomalyFlag` | anomalyFlag admin-only |
| `AdminStatsBlock` | `net`, `handle`, `totalPayout`, `plays`, `winningPlays`, `hitRateBps`, `biggestWin`, `houseProfit`, `firstActivityEpochMs`, `lastActivityEpochMs` | `net = payout − handle` (neg = loss); `biggestWin`/times null when no activity; `hitRateBps` null at `plays=0` |
| `AdminGameStatsBlock` | as Admin + `realRtpBps`, `targetRtpBps`, `toleranceBps`, `rtpDeviationFlagged` + game-specific | same null rules as server per-game |
| `RebuildResultResponse` | `lastSequenceNo`, `rowsRebuilt` | **out of scope** — modelled, not used |

**Units**: money/counters BIGINT (`number`, guard >2^53); RTP & hit rate bps; multipliers hundredths; times epoch-millis; `null` = not computable.

**Validation on ingest** (defensive, not recomputation): treat `null` metrics as "nicht berechenbar"; iterate `perGame` as-is (unknown `game` → generic block); do not assume any game is present.

## Client-only view state

| Model | Shape | Purpose |
|---|---|---|
| `CasinoStatsStatus` | `"loading" \| "ready" \| "forbidden" \| "error"` | Shared status enum (mirrors `HistoryStatus`); 403 → `forbidden`, other errors → `error`. |
| `UseServerCasinoStatsResult` | `{ data: ServerCasinoStatsResponse \| null; status; error: string \| null; reload(): Promise<void> }` | Single-fetch hook state for the server page. |
| `UsePlayerCasinoStatsResult` | `{ data: AdminPlayerCasinoStatsResponse \| null; status; error; reload() }` | Same, per uuid (tab). |
| `RtpBand` | `"in-tolerance" \| "out-of-band" \| "not-computable"` | Derived by `classifyRtpBand(realRtpBps, targetRtpBps, toleranceBps, rtpDeviationFlagged)` for the indicator. |
| `SinkSource` | `{ direction: "sink" \| "source"; label: string }` | Derived from `houseProfit` sign for the dual framing on the server page. |

No persistence, no cache beyond component state (single object per surface, refetched on `reload()`).

## Formatting mapping (display only — `lib/casino/format.ts`)

| Wire field | Transform | Example |
|---|---|---|
| `realRtpBps` / `targetRtpBps` / `hitRateBps` | `bpsToPercent` (÷100, 2 dp); `null` → "nicht berechenbar" | `9750` → `97,50 %` |
| `highestCashoutMult` / `avgCashoutMult` | `hundredthsToMultiplier` (÷100, 2 dp, "×") | `250` → `2,50×` |
| `handle` / `totalPayout` / `houseProfit` / `net` / `biggestWin` / `bestSpinWin` | `formatChips` (de-DE grouped integer; >2^53 guard) | `1234567` → `1.234.567` |
| `houseProfit` | `sinkSource` → signed label | `≥0` → "Sink (Chips entzogen)", `<0` → "Source (Chips zugeführt)" |
| `firstActivityEpochMs` / `lastActivityEpochMs` | existing epoch-ms date formatter; `null` → "—" | — |
| `rtpDeviationFlagged` + tolerance | `classifyRtpBand` → Badge (in tolerance / außerhalb Band / nicht berechenbar) | — |

## Relationships & flow

- Server page: `useServerCasinoStats()` → one `getServerCasinoStats()` call → `global` feeds summary cards + sink/source; `perGame` feeds RTP table, popularity, biggest wins, anomalies (rows where `rtpDeviationFlagged`).
- Player tab: `usePlayerCasinoStats(uuid)` → one `getPlayerCasinoStats(uuid)` call → `total` renders the net-first panel; each `perGame` entry renders a `casino-stats-panel` with game-specific rows; `anomalyFlag` (+ any future admin-only fields) render in the admin-only section; activity from first/last + most-played (the game with max `plays`).
