---
description: "Task list for Admin Casino Stats (Control Panel)"
---

# Tasks: Admin Casino Stats (Control Panel)

**Input**: Design documents from `specs/003-admin-casino-stats/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: INCLUDED — explicitly requested (component rendering, deviation-indicator logic, permission-denied path, per-player lookup renders correct numbers). Uses the existing Vitest + Testing Library setup.

**Organization**: Tasks grouped by user story (US1 → US2 → US3) for independent implementation and testing.

**Conventions (DoD, per CP frontend)**: All data via the one `api` axios client (`src/lib/api/client.ts`) + single-flight refresh; DTOs 1:1 from `WEB_API.md`; no client-side stat computation (display formatting only); `null` never rendered as 0; UI gating via `useAuth().can(node)` (backend authoritative); shadcn/Radix + Tailwind primitives only; mandatory gate `tsc --noEmit` + ESLint + `next build` green.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1 / US2 / US3 (Setup, Foundational, Polish carry no story label)

---

## Phase 1: Setup (Shared wiring)

**Purpose**: Small shared edits every story builds on. No new runtime dependency (plan.md).

- [X] T001 [P] Add `PERMISSION_CASINO_STATS = "permission.casino.stats"` to `src/lib/config.ts` (next to `PERMISSION_ECONOMY_READ`)
- [X] T002 [P] Add a `casino` endpoint group to `src/lib/api/endpoints.ts` — `server: "/api/web/casino/stats/server"`, `playerStats: (uuid) => \`/api/web/casino/stats/players/${uuid}\``, `rebuild: "/api/web/casino/stats/rebuild"` (unused) — per `contracts/casino-api.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Types, data path, formatters, and shared state UI that BOTH surfaces import.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T003 [P] Create DTO types in `src/lib/api/casino-types.ts` copied 1:1 from `contracts/casino-types.ts` (`ServerCasinoStatsResponse`, `AdminPlayerCasinoStatsResponse`, blocks, `CasinoGame`; model `null` for not-computable fields)
- [X] T004 [P] Create pure display formatters in `src/lib/casino/format.ts`: `bpsToPercent` (`null`→"nicht berechenbar"), `hundredthsToMultiplier` (÷100, "×"), `formatChips` (de-DE grouping + >2^53 guard, reuse economy `isAmountExact` approach), `classifyRtpBand(realRtpBps, targetRtpBps, toleranceBps, rtpDeviationFlagged)` → `"in-tolerance" | "out-of-band" | "not-computable"`, `sinkSource(houseProfit)` → `{direction, label}`
- [X] T005 Create `casinoApi` in `src/lib/api/casino.ts`: `getServerCasinoStats()` and `getPlayerCasinoStats(uuid)` as thin typed wrappers over `api` (depends on T002, T003)
- [X] T006 [P] Create shared states in `src/components/casino/casino-states.tsx`: `forbidden` Alert (ShieldX, names `permission.casino.stats`), `empty`, `error` (with retry button), and per-section loading skeletons — reusing `@/components/ui/{alert,card,button,skeleton,badge}`

**Checkpoint**: Types, client, formatters, and shared states ready — user stories can begin.

---

## Phase 3: User Story 1 - Server-wide casino integrity & tuning view (Priority: P1) 🎯 MVP

**Goal**: `/economy/casino` page showing server-wide handle/payout/house-profit (+ signed chip sink/source), per-game real-RTP-vs-target with an in-band/out-of-band indicator, popularity, biggest-win aggregates, and anomaly flags — all from `GET /api/web/casino/stats/server`.

**Independent Test**: As staff with `permission.casino.stats`, open Wirtschaft → Casino; verify the summary cards, RTP table (incl. "nicht berechenbar" at handle=0 and the tolerance badge), popularity, biggest wins, and anomaly rows populate from the server endpoint.

### Tests for User Story 1 ⚠️ (write first, expect fail)

- [X] T007 [P] [US1] Unit test the formatters + band logic in `src/lib/casino/format.test.ts`: `classifyRtpBand` (in-tolerance vs out-of-band vs not-computable), `bpsToPercent`/`hundredthsToMultiplier`/`formatChips` incl. `null` and >2^53 cases
- [X] T008 [P] [US1] Component test `src/components/casino/casino-rtp-table.test.tsx`: renders "in Toleranz" vs "außerhalb Band" badges and "nicht berechenbar" when `realRtpBps` is null
- [X] T009 [P] [US1] Component test `src/components/casino/casino-summary-cards.test.tsx`: shows house profit and the correct signed sink (positive) vs source (negative) framing

### Implementation for User Story 1

- [X] T010 [P] [US1] Create `src/hooks/use-server-casino-stats.ts`: single fetch via `getServerCasinoStats()`, state `status: "loading" | "ready" | "forbidden" | "error"` + `data` + `reload()`; 403 → `forbidden` (via `isForbidden`), other errors → `error` (via `describeApiError`)
- [X] T011 [P] [US1] Create `src/components/casino/casino-summary-cards.tsx` (handle, totalPayout, houseProfit + `sinkSource` signed framing) using `formatChips`
- [X] T012 [P] [US1] Create `src/components/casino/casino-rtp-table.tsx` — per game: real RTP vs target (`bpsToPercent`), tolerance band Badge from `classifyRtpBand`, null → "nicht berechenbar"
- [X] T013 [P] [US1] Create `src/components/casino/casino-popularity.tsx` — per game: handle (volume), `uniquePlayers`, `plays`
- [X] T014 [P] [US1] Create `src/components/casino/casino-biggest-wins.tsx` — per game `bestSpinWin` (Slots) / `highestCashoutMult` (Crash); NO player-attributed leaderboard (contract has none)
- [X] T015 [P] [US1] Create `src/components/casino/casino-anomalies.tsx` — list per-game rows where `rtpDeviationFlagged` is true; empty → "keine Auffälligkeiten"
- [X] T016 [US1] Create `src/app/(protected)/economy/casino/page.tsx` composing the hook + T011–T015 with progressive per-section skeletons and empty/error/forbidden states, plus a **manual refresh control** (button that calls the hook's `reload()`) per FR-021 (depends on T010–T015, T006)
- [X] T017 [US1] Restructure the Economy nav in `src/components/app-shell/nav-items.ts`: make `/economy` a parent (own page still gated by `PERMISSION_ECONOMY_READ`) with a **Casino** child `{ href: "/economy/casino", permission: PERMISSION_CASINO_STATS }`

**Checkpoint**: A node-holding staff member can reach and read the full server-wide page. MVP is demoable.

---

## Phase 4: User Story 2 - Per-player casino lookup (Priority: P2)

**Goal**: A **Casino** tab on `players/[uuid]` showing net-first totals + per-game blocks (Crash/Slots specifics), activity, and admin-only fields — from `GET /api/web/casino/stats/players/{uuid}` for ANY player.

**Independent Test**: As staff with the node, open any player's Casino tab; verify total net first, per-game net/handle/payout/plays/hit-rate/biggest-win, Crash (highest/avg cashout, busts) and Slots (best win), activity (first/last, most-played), and `anomalyFlag`; a no-activity player shows an empty state, not an error; looking up a different UUID shows that player's numbers.

### Tests for User Story 2 ⚠️

- [X] T018 [P] [US2] Component test `src/components/casino/player-casino-tab.test.tsx`: for a mocked `getPlayerCasinoStats(uuid)` response, the panel renders the correct net-first totals and per-game numbers (per-player lookup shows the right figures); a no-activity response renders the empty state
- [X] T019 [P] [US2] Component test `src/components/casino/casino-stats-panel.test.tsx`: Crash block shows cashout/bust rows, Slots block shows best win, and `null` game-specific fields render as "—"

### Implementation for User Story 2

- [X] T020 [P] [US2] Create `src/hooks/use-player-casino-stats.ts` (by `uuid`): same status/reload shape as T010, via `getPlayerCasinoStats(uuid)`
- [X] T021 [P] [US2] Create `src/components/casino/casino-stats-panel.tsx` — net-first block reused for `total` and each `perGame`: net, handle, payout, plays, hit rate, biggest win + game-specific rows (Crash: highest/avg cashout, busts; Slots: best win); `null` → "—"
- [X] T022 [US2] Create `src/components/casino/player-casino-tab.tsx` composing the hook + panels + activity (first/last via epoch formatter, most-played = max `plays`) + admin-only section (`anomalyFlag`, plus any future contract fields, defensively) + loading/empty/error/forbidden states, plus a **manual refresh control** (button that calls the hook's `reload()`) per FR-021 (depends on T020, T021, T006)
- [X] T023 [US2] Wire the gated **Casino** tab into `src/app/(protected)/players/[uuid]/page.tsx` following the existing `canEconomy` pattern: `const canCasino = can(PERMISSION_CASINO_STATS)` → conditional `<TabsTrigger value="casino">` + `<TabsContent><PlayerCasinoTab uuid={uuid} /></TabsContent>`

**Checkpoint**: US1 + US2 both work independently.

---

## Phase 5: User Story 3 - Clean access gating for staff without the node (Priority: P3)

**Goal**: A `casino.stats`-only holder still sees the Economy category and the Casino page; a staff member lacking the node sees no nav entries and a clean no-access state on direct navigation; the CP shell stays intact.

**Independent Test**: (a) Staff without `casino.stats`: Casino nav entry + player tab hidden; deep-link to `/economy/casino` → clean "Keine Berechtigung" naming the node, shell intact. (b) Staff with `casino.stats` but not `economy.read`: the Wirtschaft category and Casino child are visible and reachable.

### Tests for User Story 3 ⚠️

- [X] T024 [P] [US3] Test `src/app/(protected)/economy/casino/casino-page.test.tsx`: a 403 from the server endpoint renders the forbidden state (names `permission.casino.stats`), not a broken/empty page
- [X] T025 [P] [US3] Test `src/components/app-shell/app-sidebar.test.tsx`: the Economy parent is visible when only its Casino child is permitted (casino.stats without economy.read), and hidden when neither child nor own permission is held

### Implementation for User Story 3

- [X] T026 [US3] Enhance the nav filter in `src/components/app-shell/app-sidebar.tsx`: render a parent when `(!parent.permission || can(parent.permission))` **or** at least one child passes its own permission; keep the parent's own link degrading to its page's forbidden state if its own permission is missing (depends on T017)
- [X] T027 [US3] Apply the same visibility rule and surface permitted children in `src/components/app-shell/command-menu.tsx` so the Casino page is reachable from the command palette for node holders (depends on T017)

**Checkpoint**: All three stories independently functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T028 [P] Accessibility pass on `casino-rtp-table.tsx` / badges: aria labels for the in-band/out-of-band indicator and tooltips for bps/multiplier meanings (Constitution V)
- [X] T029 [P] Contract-fidelity + reuse audit: confirm every displayed value maps 1:1 to a STATS-1 field (no client computation); that the shared `api`/`isForbidden`/`describeApiError` + UI primitives are reused (Constitution I/IV/V); and that the server house-profit / chip sink-source figure is **consistent with the Economy view** (same economy-event source) per SC-005
- [ ] T030 Run `quickstart.md` end-to-end against a running STATS-1 backend (both surfaces, all states, casino.stats-only holder) — PENDING: requires a live backend; automated gates (T031) + component/hook tests cover the surfaces in isolation
- [X] T031 Quality gate: `npm run typecheck` + `npm run lint` + `npm run build` all green; recommended `npm run test` green

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (P1: T001–T002)**: start immediately.
- **Foundational (P2: T003–T006)**: after Setup; **blocks all stories**. T005 depends on T002+T003.
- **US1 (P3)**: after Foundational. **MVP.**
- **US2 (P4)**: after Foundational. Independent of US1.
- **US3 (P5)**: after Foundational; T026/T027 depend on US1's **T017** (nav restructure).
- **Polish (P6)**: after the desired stories are complete.

### Within stories

- Tests first (expect fail) → hook + components → page/tab composition → nav wiring.
- US1: T010–T015 [P] → T016 → T017. US2: T020–T021 [P] → T022 → T023. US3: T026, T027.

### Parallel opportunities

- Setup: T001, T002 in parallel.
- Foundational: T003, T004, T006 in parallel (T005 after T002+T003).
- US1 tests T007–T009 in parallel; components T011–T015 in parallel.
- US2 tests T018–T019 in parallel; T020, T021 in parallel.
- US3 tests T024–T025 in parallel.

---

## Parallel Example: User Story 1

```bash
# Tests (write first):
Task: "Unit test formatters + classifyRtpBand in src/lib/casino/format.test.ts"
Task: "Component test casino-rtp-table in src/components/casino/casino-rtp-table.test.tsx"
Task: "Component test casino-summary-cards in src/components/casino/casino-summary-cards.test.tsx"

# Components (after hook T010):
Task: "casino-summary-cards.tsx"
Task: "casino-rtp-table.tsx"
Task: "casino-popularity.tsx"
Task: "casino-biggest-wins.tsx"
Task: "casino-anomalies.tsx"
```

---

## Implementation Strategy

### MVP first (US1 only)

1. Setup (T001–T002) → Foundational (T003–T006).
2. US1 (T007–T017) → **STOP & VALIDATE** the server page against a running backend.
3. Demo the server-wide integrity/RTP view.

### Incremental delivery

1. Foundation ready → US1 (MVP, server page) → US2 (player tab) → US3 (gating hardening).
2. Each story is independently testable and adds value without breaking the previous.

---

## Notes

- [P] = different files, no incomplete dependencies.
- Chips carry no currency metadata — `formatChips` is integer grouping, not `formatMoney`.
- The `POST .../rebuild` endpoint is intentionally NOT surfaced (out of scope).
- 401 is handled by the central client (silent refresh); only 403 becomes the `forbidden` UI.
- Commit after each task or logical group; keep the mandatory gate green throughout.
