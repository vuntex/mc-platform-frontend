# Implementation Plan: Economy Web Interface

**Branch**: `001-frontend-economy` | **Date**: 2026-07-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-frontend-economy/spec.md`

## Summary

Add the read-only economy surface to the Next.js web console in one slice: a **player Economy tab**
(balances + transaction history + live updates), a **server-wide Economy page** (filterable feed +
live ticker), and a **transaction detail page** (SINGLE/TRANSFER, reachable by row-click or ID
lookup). All data flows through the existing centralized API layer and its single-flight refresh; a
new **fetch-based SSE client** carries the Bearer token for live updates. Money is handled as
smallest-unit integers and formatted centrally. Backend contracts are taken 1:1 from `ECO_API.md`
and verified against `mc-platform-backend`.

## Technical Context

**Language/Version**: TypeScript 5.7 (strict), React 19, Next.js 15 (App Router)
**Primary Dependencies**: Existing `api` axios client + token-store + auth-context; shadcn/Radix UI
(Table, Select, Tabs, Dialog, Tooltip, Alert, Badge, Card); Tailwind 3. **New**:
`@microsoft/fetch-event-source` (SSE with Bearer header); **new (dev, optional gate)** Vitest +
Testing Library.
**Storage**: None client-side beyond in-memory state (balances map, paged lists, UUID→name cache).
Access token stays in memory (token-store); no persistence.
**Testing**: Vitest + Testing Library for pure logic + key components (recommended, see Constitution
Check). Mandatory gate remains `tsc --noEmit` + ESLint + `next build`.
**Target Platform**: Modern browsers (web console). Backend at `API_BASE_URL`.
**Project Type**: Web frontend (single Next.js app) talking to a fixed Spring backend.
**Performance Goals**: Live updates visible ≤ 5s (SC-004); pagination default 50/page; feeds remain
responsive on very long lists (keyset paging).
**Constraints**: No second networking path (reuse `api` + refresh, FR-020); money never via float
(FR-015); single permission node `permission.economy.read` (verified).
**Scale/Scope**: Read-only slice; 3 pages/surfaces, ~4 read endpoints + 1 SSE stream.

**Cross-repo dependency (RESOLVED)**: `GET /api/web/economy/players/{uuid}/history`
(JWT + `permission.economy.read`; params `currency/type/before/limit`) is now **implemented** in
`mc-platform-backend` (OVP-001 decision). Player balances, server feed, detail, and SSE also exist
and are verified.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Backend Contract Fidelity | ✅ PASS | Types copied 1:1 from `ECO_API.md`; endpoints + permission node + player-history gap verified against `mc-platform-backend` (research R1/R2). Nothing invented. |
| II. Type Safety & Build Integrity | ✅ PASS | Wire types are explicit interfaces; `number` for money matches authoritative types; no `any` planned. Gate = green `tsc --noEmit`. |
| III. Security & Auth Hygiene | ✅ PASS | Reuses memory token + single-flight refresh; SSE sets Bearer via `getAccessToken()`; **rejected** the ungated `/api/players/...` history path in favor of a gated web endpoint; UI gating is convenience, backend authoritative. |
| IV. Centralized, Layered Architecture | ✅ PASS | New `economyApi` module over the single `api` instance; endpoints in `endpoints.ts`; hooks follow `use-roles`; no parallel axios/fetch for data. SSE is a dedicated client that still uses the shared token + refresh. |
| V. Consistent UI & UX System | ✅ PASS | Reuses existing Table/Select/Tabs/Dialog/Alert/Badge; player tab uses the existing (currently disabled) `economy` tab slot; proactive 403/404/empty states. |

**Quality gate (constitution §Quality Gates)**: `tsc --noEmit` + ESLint + `next build` must pass.
Tests recommended for money/staleness/name-cache + key components (not the mandatory gate).

**Violations / Complexity**: None requiring justification. One **new dependency**
(`@microsoft/fetch-event-source`) — justified: native `EventSource` cannot send the required Bearer
header (research R3). One **new dev dependency** (Vitest) — proportionate to money/staleness risk.

## Project Structure

### Documentation (this feature)
```text
specs/001-frontend-economy/
├── plan.md              # This file
├── research.md          # Phase 0 output (OVP resolutions + tech decisions)
├── data-model.md        # Phase 1 output (DTOs + client state models)
├── contracts/
│   ├── economy-types.ts # TS types copied 1:1 from ECO_API.md
│   └── economy-api.md   # Endpoint contracts (incl. new player-history web endpoint)
├── quickstart.md        # Phase 1 output (how to run/verify)
└── tasks.md             # Phase 2 output (/speckit-tasks — NOT created here)
```

### Source Code (repository root) — planned additions, matching existing conventions
```text
src/
├── lib/
│   ├── api/
│   │   ├── endpoints.ts          # + economy group (edit)
│   │   ├── economy-types.ts      # NEW — DTOs from contracts/economy-types.ts
│   │   └── economy.ts            # NEW — economyApi: getPlayerBalances/getServerHistory/
│   │                             #        getPlayerHistory/getTransaction (over `api`)
│   ├── economy/
│   │   ├── sse-client.ts         # NEW — fetch-based SSE (Bearer + refresh + reconnect + staleness)
│   │   ├── name-cache.ts         # NEW — UUID→name cache
│   │   └── format.ts             # NEW — formatAmount + de-DE grouping + >2^53 guard
├── hooks/
│   ├── use-player-balances.ts    # NEW — balances + SSE merge (per player)
│   ├── use-economy-history.ts    # NEW — keyset "load more" + filters (player & server)
│   ├── use-transaction.ts        # NEW — single transaction (404 → not-found state)
│   └── use-economy-stream.ts     # NEW — subscribe to sse-client, staleness filter
├── components/economy/           # NEW feature folder
│   ├── balances-list.tsx
│   ├── transaction-table.tsx     # reuses ui/table + ui/select filters
│   ├── economy-filters.tsx       # currency/type/source selects
│   ├── transaction-detail.tsx    # SINGLE vs TRANSFER legs (+ 1-leg edge case)
│   ├── transaction-search.tsx    # ID lookup → detail route
│   └── player-economy-tab.tsx    # mounted into existing player page tab
└── app/(protected)/
    ├── economy/page.tsx                               # NEW — server-wide page
    └── economy/transactions/[transactionId]/page.tsx # NEW — detail route
# edits: src/app/(protected)/players/[uuid]/page.tsx (enable economy tab),
#        src/components/app-shell/nav-items.ts (+ /economy nav, permission-gated)
```

**Structure Decision**: Single Next.js app; economy code lives in the established layers
(`lib/api`, `lib/*`, `hooks`, `components/<feature>`, `app/(protected)`), reusing canonical building
blocks (research R9). No new architectural layer.

## Phase 0 — Research (complete)

All unknowns resolved in [research.md](./research.md): OVP-001 (mirror player-history as a web
endpoint), OVP-002 (single permission node), SSE transport, reconnect/staleness, name cache, money
type + BIGINT guard, fetch pattern + keyset pagination, SSE↔pagination merge, reuse map, test
approach.

## Phase 1 — Design & Contracts (complete)

- [data-model.md](./data-model.md) — wire DTOs + client-only state models (BalanceMap, PagedList,
  PlayerNameCache, EconomyViewStatus) + validation rules.
- [contracts/economy-types.ts](./contracts/economy-types.ts) — TS types 1:1 from ECO_API.md.
- [contracts/economy-api.md](./contracts/economy-api.md) — per-endpoint request/response/errors,
  including the new gated player-history endpoint.
- [quickstart.md](./quickstart.md) — run + end-to-end verification steps.
- Agent context (`CLAUDE.md`) updated to point at this plan.

## Open Edge Cases (surface before `/speckit-tasks`)

Per the plan prompt — call these out now so tasks/tests cover them:
- **SSE auth-refresh race**: a frame arrives / stream 401s mid single-flight refresh — the SSE client
  must await the shared refresh promise, not start a second refresh, then reconnect.
- **Cursor consistency on concurrent SSE insert**: live inserts prepend + de-dupe by
  `sequenceNo`/`transactionId` and MUST NOT move `nextCursor` or duplicate across "load more" pages.
- **Very long `source` lists**: the `source` filter is free-form (e.g. `PLUGIN:pay`, `SYSTEM:initial`)
  with potentially many values and no "list sources" endpoint — default to free-text/typeahead input.
- **BIGINT > 2^53 realistic?**: confirm max realistic amounts with backend; if reachable, switch
  economy responses to a scoped `transformResponse` bigint/string parse (research R6).
- **Backend endpoint availability**: RESOLVED — the player-history web endpoint (OVP-001) is
  implemented; the balances+SSE-only fallback is retained only as defensive degradation.

## Complexity Tracking

No constitution violations require justification. Notable additions (not violations):

| Addition | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| `@microsoft/fetch-event-source` dependency | SSE needs a Bearer header; native `EventSource` cannot send headers | Cookie/proxy token bridge bypasses the memory-token model (Principle III) |
| New backend endpoint (player-history web mirror) | Consistent, permission-gated auth for the player tab | Ungated `/api/players/...` path leaves history unprotected server-side (Principle III) |
| Vitest dev dependency | Money/staleness/name-cache correctness | No tests leaves the highest-risk pure logic unguarded |

## Definition of Done

- `tsc --noEmit`, ESLint, `next build` all green (mandatory gate).
- Recommended tests green: `formatAmount`/guard, staleness filter, name cache; table paginate+filter,
  detail SINGLE/TRANSFER + 1-leg, 403/404 UI; SSE client reconnect + staleness (mock stream).
- Player tab, server page, detail page, and SSE verified end-to-end against a running backend (or the
  documented manual steps in quickstart.md).
- No duplication: reused `api` layer, token-store/refresh, Table, Tabs, nav-gating, error helpers.
- Spec reconciliations applied (FR-022 single node; player-tab history via gated web endpoint).
