---
description: "Task list for Economy Web Interface (001-frontend-economy)"
---

# Tasks: Economy Web Interface

**Input**: Design documents from `/specs/001-frontend-economy/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: INCLUDED — explicitly requested (plan §Definition of Done; PROMPT_tasks). Mandatory gate
remains `tsc --noEmit` + ESLint + `next build`; tests are the recommended safety net for money /
staleness / name-cache and key components.

**Organization**: Grouped by user story (US1 player tab = P1 MVP, US2 server page = P2, US3 detail =
P3). Shared building blocks live in Foundational so all stories are unblocked.

**Legend**: `[P]` = parallelizable (different files, no incomplete deps). `⟲` = touches/reuses an
existing pattern — reuse, don't rebuild (per plan Principle IV; PROMPT §Querschnitt).

> **Cross-repo dependency (RESOLVED)**: US1 history uses the backend endpoint
> `GET /api/web/economy/players/{uuid}/history` (OVP-001), which is now **implemented** (JWT +
> `permission.economy.read`; params `currency/type/before/limit`). No longer a blocker; the
> balances+SSE-only fallback (T107) is retained only as defensive degradation.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 [P] Add `@microsoft/fetch-event-source` to dependencies in `package.json`
- [x] T002 [P] Add dev deps `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`; create `vitest.config.ts` (jsdom env, `@/*` alias) and add `"test": "vitest run"` script in `package.json`
- [x] T003 [P] Create test setup `vitest.setup.ts` (jest-dom matchers) and reference it from `vitest.config.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: Blocks all user stories.

- [x] T004 [P] ⟲ Add economy wire types to `src/lib/api/economy-types.ts` (copy 1:1 from `specs/001-frontend-economy/contracts/economy-types.ts`; matches existing `types.ts` style) — satisfies Principle I
- [x] T005 ⟲ Add `economy` endpoint group to `src/lib/api/endpoints.ts` (`playerBalances`, `playerHistory`, `history`, `transaction`, `stream` per contracts/economy-api.md)
- [x] T006 ⟲ Implement `economyApi` reads in `src/lib/api/economy.ts` over the existing `api` instance: `getPlayerBalances`, `getServerHistory`, `getPlayerHistory`, `getTransaction` (typed, throw AxiosError) — depends on T004, T005 (satisfies FR-020)
- [x] T007 [P] Implement money util in `src/lib/economy/format.ts` (`formatAmount(units, decimalPlaces)` from ECO_API + `de-DE` grouping + `>= Number.MAX_SAFE_INTEGER` guard) with unit test `src/lib/economy/format.test.ts` — satisfies FR-015, SC-001
- [x] T008 [P] Implement UUID→name cache in `src/lib/economy/name-cache.ts` (seed from responses, lazy fill, fallback) with unit test `src/lib/economy/name-cache.test.ts` — satisfies FR-016
- [x] T009 [P] ⟲ Implement fetch-based SSE client in `src/lib/economy/sse-client.ts`: Bearer from `getAccessToken()` (token-store), on 401 await existing single-flight `refreshSession()` then reconnect, backoff reconnect, `AbortController` cleanup, staleness filter on `version` per `(playerUuid,currencyCode)`; mockable-stream unit test `src/lib/economy/sse-client.test.ts` — satisfies FR-017, FR-018, FR-020
- [x] T010 Implement `useEconomyStream` hook in `src/hooks/use-economy-stream.ts` (subscribe/cleanup around sse-client, expose latest frames, apply staleness) — depends on T009
- [x] T011 ⟲ Implement generic keyset history hook in `src/hooks/use-economy-history.ts` (state `entries/nextCursor/status/loadingMore/filters`; "load more" via `before=nextCursor`; filter change resets list+cursor; 403→`forbidden`, mirrors `use-roles`) — depends on T006 (satisfies FR-002/003/005/006, SC-003)
- [x] T012 [P] ⟲ Build shared transaction table in `src/components/economy/transaction-table.tsx` (reuse `components/ui/table`; newest-first; transfer counterparty inline from `counterpartyUuid`; row-click callback) with component test `src/components/economy/transaction-table.test.tsx` — satisfies FR-007, SC-005
- [x] T013 [P] ⟲ Build filter controls in `src/components/economy/economy-filters.tsx` with a `fields` prop (`{currency, type, source}`) so callers choose which controls render (currency/type via `components/ui/select`; `source` free-text/typeahead — SERVER-ONLY, no list-sources endpoint) with component test — satisfies FR-003/006

**Checkpoint**: Foundation ready — user stories can proceed.

---

## Phase 3: User Story 1 — Player Economy Tab (Priority: P1) 🎯 MVP

**Goal**: A new Economy tab on the player page showing formatted balances + paginated/filterable
history, updating live.

**Independent Test**: Open a player with activity → balances render with correct precision; history
pages via "load more" with filters; a new transaction appears live ≤5s.

### Tests for User Story 1

- [x] T100 [P] [US1] Test `use-player-balances` merges SSE frames with staleness (mock stream) in `src/hooks/use-player-balances.test.ts`
- [x] T101 [P] [US1] Component test `balances-list` (precision, `symbol:null` fallback, empty-but-intact state) in `src/components/economy/balances-list.test.tsx`

### Implementation for User Story 1

- [x] T102 [P] [US1] Implement `use-player-balances` hook in `src/hooks/use-player-balances.ts` (balances fetch + live merge as map keyed by currency, staleness-gated) — depends on T006, T010
- [x] T103 [P] [US1] ⟲ Build `balances-list` in `src/components/economy/balances-list.tsx` (reuse `ui/card`/`ui/table`; `formatAmount`) — satisfies FR-001
- [x] T104 [US1] Compose `player-economy-tab` in `src/components/economy/player-economy-tab.tsx` (balances-list + history via `use-economy-history` in player mode + `economy-filters` with `fields={{currency,type}}` (no `source` — player history endpoint has no source param) + "load more") — depends on T102, T103, T011, T012, T013 (satisfies FR-002/003)
- [x] T105 [US1] ⟲ Enable the existing (currently disabled) `economy` tab in `src/app/(protected)/players/[uuid]/page.tsx` (remove `disabled`/"bald" badge, add `TabsContent` mounting `player-economy-tab`; render the economy tab only when `useAuth().can('permission.economy.read')`, otherwise hide it) — depends on T104 (satisfies FR-022)
- [x] T106 [US1] Wire per-player live updates `…/stream?player={uuid}` into the tab (merge balances + prepend history without moving the cursor) — depends on T104, T010 (satisfies FR-004, SC-004)
- [x] T107 [US1] Player-tab states: empty player (intact UI), missing `playerName` fallback, 403 "no permission"; if the player-history web endpoint is unavailable, degrade to balances+SSE only — satisfies FR-019/022, SC-006

**Checkpoint**: US1 independently functional (MVP).

---

## Phase 4: User Story 2 — Server-Wide Economy Page (Priority: P2)

**Goal**: A top-level `/economy` page with a filterable, newest-first server feed and a live ticker;
rows open the detail page.

**Independent Test**: Open `/economy` → feed newest-first with names + transfer counterparties inline;
currency/type/source filters work; ticker updates live; row click → detail.

### Tests for User Story 2

- [x] T108 [P] [US2] Integration test: server feed paginates via `before/nextCursor` with no gaps/dupes and filters apply, in `src/app/(protected)/economy/economy-page.test.tsx`
- [x] T109 [P] [US2] Test: transfer row renders counterparty inline (no extra call) in same/adjacent test file

### Implementation for User Story 2

- [x] T110 [US2] Build server page route `src/app/(protected)/economy/page.tsx` (compose `transaction-table` + `economy-filters` + "load more" via `use-economy-history` server mode + row-click→detail nav) — depends on T011, T012, T013 (satisfies FR-005/006/009)
- [x] T111 [P] [US2] ⟲ Add permission-gated `/economy` nav entry in `src/components/app-shell/nav-items.ts` (`permission: permission.economy.read`) — satisfies FR-022
- [x] T112 [US2] Wire unfiltered live ticker `…/stream` into the feed (prepend + de-dupe by `sequenceNo`/`transactionId`, cursor untouched) — depends on T110, T010 (satisfies FR-008, SC-004)
- [x] T113 [US2] Server page empty/loading/403 states — satisfies FR-019, SC-006/008

**Checkpoint**: US1 and US2 both independently functional.

---

## Phase 5: User Story 3 — Transaction Detail & Lookup (Priority: P3)

**Goal**: A detail page rendering SINGLE/TRANSFER (and the 1-leg edge case), reachable by row-click or
ID lookup; unknown ID → clean not-found.

**Independent Test**: Open a SINGLE and a TRANSFER by ID; both render with names + direction; search a
valid ID → detail; unknown ID → not-found.

### Tests for User Story 3

- [x] T114 [P] [US3] Component test `transaction-detail`: SINGLE (1 leg), TRANSFER (2 legs), 1-leg edge case, metadata parse best-effort, in `src/components/economy/transaction-detail.test.tsx`
- [x] T115 [P] [US3] Test: unknown ID → not-found UI in `src/app/(protected)/economy/transactions/transaction-detail-page.test.tsx`

### Implementation for User Story 3

- [x] T116 [P] [US3] Implement `use-transaction` hook in `src/hooks/use-transaction.ts` (`getTransaction`; 404 → `notfound` state, not error) — depends on T006 (satisfies FR-013)
- [x] T117 [P] [US3] Build `transaction-detail` in `src/components/economy/transaction-detail.tsx` (direction from `eventType`; SINGLE/TRANSFER/1-leg; `metadata` display; `formatAmount`) — satisfies FR-010/011/012/014
- [x] T118 [US3] Build detail route `src/app/(protected)/economy/transactions/[transactionId]/page.tsx` (`use-transaction` + `transaction-detail` + 404 UI) — depends on T116, T117 (satisfies FR-013, SC-007)
- [x] T119 [US3] Build `transaction-search` in `src/components/economy/transaction-search.tsx` (ID input → navigate to detail route) — satisfies FR-013
- [x] T120 [US3] Mount `transaction-search` on the server page and confirm row-click→detail linking (integrates US2) — depends on T119, T110

**Checkpoint**: All user stories independently functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T121 [P] ⟲ Cross-cutting auth/permission states via `errors.ts` helpers: verify 401→existing refresh/login; consistent 403 "no permission" view across tab/page/detail; 404 on detail — satisfies FR-019, SC-008
- [x] T122 [P] Edge-case hardening + tests: `symbol:null`, missing `playerName` (name-cache fallback), amount `>= Number.MAX_SAFE_INTEGER` guard behavior — satisfies FR-015/016, SC-001/006
- [x] T123 [P] SSE robustness in real context: auth-refresh race (await shared single-flight promise, no double refresh), reconnect backoff, cleanup on unmount/route change — plan §Open Edge Cases
- [x] T124 [P] ⟲ Accessibility pass on new components (preserve Radix semantics, labels, keyboard) — Principle V
- [x] T125 [P] ⟲ Duplication check: confirm no second axios/fetch data path, and Table/Tabs/nav/error helpers reused — Principle IV
- [x] T126 Quality gate: `npm run typecheck && npm run lint && npm run build` green; `npx vitest run` green — plan §DoD
- [ ] T127 Manual E2E per `specs/001-frontend-economy/quickstart.md` against a running backend; document results — plan §DoD
- [ ] T128 [P] Confirm realistic max amount with backend; if values >= `Number.MAX_SAFE_INTEGER` are reachable, add a scoped `transformResponse` in `src/lib/api/economy.ts` parsing money fields as bigint/string and adapt `src/lib/economy/format.ts` — satisfies FR-015 exactness

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (P1)**: no deps.
- **Foundational (P2)**: after Setup — BLOCKS all stories.
- **US1/US2/US3 (P3–P5)**: after Foundational; independently testable. US1 history also needs the
  backend player-history endpoint (OVP-001); US2/US3 have no backend dependency beyond existing.
- **Polish (P6)**: after the desired stories.

### Key intra-story deps
- T006 ← T004,T005. T010 ← T009. T011 ← T006.
- US1: T104 ← {T102,T103,T011,T012,T013}; T105 ← T104; T106 ← {T104,T010}.
- US2: T110 ← {T011,T012,T013}; T112 ← {T110,T010}.
- US3: T118 ← {T116,T117}; T120 ← {T119,T110}.

### External Dependencies (outside this frontend repo)
- **[BACKEND] `GET /api/web/economy/players/{uuid}/history`** (JWT + `permission.economy.read`;
  params `currency/type/before/limit`; returns `EconomyHistoryResponse` with `player` set). Serves:
  US1 history (T104/T105). **Status: DONE** — implemented in `mc-platform-backend`. Fallback (T107
  balances+SSE only) retained as defensive degradation.

### Parallel Opportunities
- Setup: T001, T002, T003 in parallel.
- Foundational: T004, T007, T008, T009, T012, T013 in parallel (T005/T006/T010/T011 have deps).
- After Foundational: US1, US2, US3 can be built in parallel by different people (US1 gated on backend
  endpoint for its history only).
- Per story: the `[P]` test tasks and independent components run in parallel.

---

## Parallel Example: Foundational
```bash
Task: "Add economy wire types in src/lib/api/economy-types.ts"      # T004
Task: "Money util + test in src/lib/economy/format.ts"             # T007
Task: "Name cache + test in src/lib/economy/name-cache.ts"         # T008
Task: "SSE client + test in src/lib/economy/sse-client.ts"         # T009
Task: "Transaction table + test in src/components/economy/transaction-table.tsx"  # T012
Task: "Filters + test in src/components/economy/economy-filters.tsx"              # T013
```

## Implementation Strategy

- **MVP**: Setup → Foundational → US1 (player tab). Stop & validate. (If backend player-history
  endpoint isn't ready, US1 ships balances+SSE; history follows.)
- **Incremental**: add US2 (server page) → US3 (detail) → Polish. Each adds value without breaking
  prior stories.

## Notes
- `[P]` = different files, no incomplete deps. `⟲` = reuse existing pattern (do not duplicate).
- Each task is a focused commit naming its file(s), the acceptance criterion/FR it serves, and its
  test. Verify story-level tests fail before implementing.
- Mandatory completion gate: typecheck + lint + build green (constitution §Quality Gates).
