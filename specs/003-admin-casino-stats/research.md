# Phase 0 Research: Admin Casino Stats

All decisions below are grounded in `mc-platform-backend/docs/WEB_API.md` (§ "Casino-Stats (Admin, Slice 012)") and the existing CP frontend conventions. No NEEDS CLARIFICATION remain.

## R1 — STATS-1 admin contract (endpoints, DTOs, units)

**Decision**: Consume exactly two GET endpoints, model DTOs 1:1.

- `GET /api/web/casino/stats/server` → `ServerCasinoStatsResponse`
- `GET /api/web/casino/stats/players/{uuid}` → `AdminPlayerCasinoStatsResponse`
- Auth (both): `aud=STAFF` (matcher `/api/web/**`) **plus** `permission.casino.stats` via the PermissionResolver. Missing node / wrong audience → **403**; no/invalid token → **401**.
- Units: money & counters are **BIGINT**; RTP and hit rate are in **basis points (bps)**; multipliers in **hundredths** (100 = 1.00×); times in **epoch-millis**; **`null` = "not computable"**.
- Derivation: real RTP = `payout*10000/handle` (bps, `null` when `handle=0`). Target RTP: Slots from `slot_model`, Crash from `10000 − casino.crash.house_edge_bps`. Tolerance: `slot_model.rtp_tolerance_bps` / `casino.stats.crash_rtp_tolerance_bps`. Anomaly (per-player): `|net| > casino.stats.anomaly_net_threshold`. `rtpDeviationFlagged` = `|real − target| > tolerance`.

**Rationale**: Constitution I — the backend is the single source of truth; these are the documented, code-generated shapes.

**Alternatives considered**: Deriving server aggregates from the economy feed on the client — rejected (would be a second, drifting truth and violates FR-015 "no client computation").

## R2 — "Biggest wins server-wide" scope

**Decision**: Show the per-game aggregates the server contract exposes — `bestSpinWin` (Slots) and `highestCashoutMult` (Crash) per `ServerGameStatsBlock` — and do **not** build a player-attributed server-wide leaderboard.

**Rationale**: `ServerStatsBlock`/`ServerGameStatsBlock` contain no per-player biggest-win list; inventing one would violate Constitution I. This matches the spec's edge-case note and FR-009.

**Alternatives considered**: A "top winners" table — rejected; no contract field supplies it. If the backend later adds one, it is a follow-up slice.

## R3 — Data freshness

**Decision**: Load on navigation (page/tab open) + a manual **refresh** control. No polling, no SSE.

**Rationale**: Clarify session answer; STATS-1 exposes no casino-stats stream (unlike the economy balance stream). The rollup projection is computed on-read and is seconds-stale — acceptable for an admin dashboard (FR-021).

**Alternatives considered**: Interval polling (needless load, marginal value for aggregates) and SSE (no backend endpoint → out of scope).

## R4 — Access gating & nav placement

**Decision**: Gate visibility on `permission.casino.stats` **alone**. Restructure the Economy nav entry into a parent (`/economy`, own page still gated by `permission.economy.read`) with a **Casino** child (`/economy/casino`, gated by `permission.casino.stats`), and enhance the shared nav filter so a parent renders when its own permission passes **or at least one child is visible**.

**Rationale**: Clarify answer + FR-017/US3-AS5. The current sidebar filter (`NAV_ITEMS.filter(i => !i.permission || can(i.permission))` in `app-sidebar.tsx:19`, mirrored in `command-menu.tsx:37`) would hide a permissioned child whenever the parent's own permission fails. The minimal correct fix is a parent-visible-if-any-child-visible rule. The STATS-1 endpoint enforces only `casino.stats`, so the UI must not require `economy.read` to reach the Casino page.

**Alternatives considered**: (a) Top-level "Casino" nav item — rejected, spec fixes placement inside the Economy menu. (b) Requiring both nodes — rejected, contradicts the clarified gating and backend authority.

## R5 — Number formatting (no computation, only presentation)

**Decision**: Add `src/lib/casino/format.ts` with pure helpers: `bpsToPercent` (÷100, 2 dp; `null`→"nicht berechenbar"), `hundredthsToMultiplier` (÷100, 2 dp, "×"), `formatChips` (de-DE grouped integer; reuse the economy `isAmountExact`/grouping approach for the >2^53 guard), `classifyRtpBand` (returns `in-tolerance | out-of-band | not-computable` from `realRtpBps`, `targetRtpBps`, `toleranceBps`/`rtpDeviationFlagged`), and `sinkSource` (label + sign from `houseProfit`: ≥0 = "Sink — Chips entzogen", <0 = "Source — Chips zugeführt"). Reuse existing epochMs/date formatting.

**Rationale**: Constitution V + FR-015/016. These are display transforms only, never statistics. Chips carry no currency/decimal metadata, so formatting is integer grouping (simpler than economy money).

**Alternatives considered**: Reusing `formatMoney` (needs currency meta chips don't have) — rejected; a dedicated chip formatter is clearer.

## R6 — Reuse map (do not rebuild)

**Decision**: Reuse, one-for-one with `001-frontend-economy`:
- `src/lib/api/client.ts` (`api`) + token-store + single-flight refresh — the only data path.
- `src/lib/api/errors.ts` `isForbidden` / `describeApiError` for the `forbidden`/`error` split.
- Hook shape from `use-roles`/`use-economy-history`: `status: "loading" | "ready" | "forbidden" | "error"` + `reload()` (no pagination — single object per surface).
- `useAuth().can(node)` for UI gating; permission constant in `src/lib/config.ts` (where `PERMISSION_ECONOMY_READ` lives).
- Player tab pattern from `players/[uuid]/page.tsx` (`canEconomy && <TabsTrigger/> + <TabsContent/>`).
- Server-page forbidden pattern from `economy/page.tsx` (`ShieldX` Alert naming the missing node).
- shadcn primitives: Card, Table, Alert, Badge, Button, Tabs, Tooltip, Skeleton.

**Rationale**: Constitution IV/V; the economy slice already established these patterns and passed review.

## R7 — Game enumeration

**Decision**: Type `game` as `"CRASH" | "SLOTS" | "OTHER"` but render defensively: iterate whatever `perGame` entries the response contains; show Crash-specific rows (`highestCashoutMult`, `avgCashoutMult`, `bustCount`) and Slots-specific rows (`bestSpinWin`) only where those fields are non-null, and a generic block otherwise.

**Rationale**: Future games appear as new `perGame` rows; defensive rendering avoids a broken UI and needs no client knowledge of game math.

## R8 — Rebuild endpoint

**Decision**: Do **not** surface `POST /api/web/casino/stats/rebuild`. Model no UI for it (optionally keep the type for completeness only).

**Rationale**: Spec "Out of Scope" — this is a backend maintenance/projection-replay op, not a read; the feature is a read-only consumer.
