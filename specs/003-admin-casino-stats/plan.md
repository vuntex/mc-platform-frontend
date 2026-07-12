# Implementation Plan: Admin Casino Stats (Control Panel)

**Branch**: `003-admin-casino-stats` | **Date**: 2026-07-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-admin-casino-stats/spec.md`

## Summary

Add a **staff-facing, read-only casino-stats surface** to the existing CP in one slice, layered onto the current app rather than building anything new:

- A **server-wide Casino page** as a child route of the existing Economy category (`/economy/casino`), with a nav entry inside the Economy menu.
- A **per-player Casino tab** on the existing player detail view (`players/[uuid]`), via the established Tabs pattern.

All data comes from the STATS-1 admin read-model (`/api/web/casino/stats/**`, `aud:"staff"` + `permission.casino.stats`), consumed through the **existing** central axios client (`src/lib/api/client.ts`) and its single-flight silent refresh. No new networking path, no SSE. DTO types are derived **1:1** from `WEB_API.md` (Slice 012). The frontend computes **no statistics** — it only fetches, formats (bps→%, hundredths→×, epochMs→time, chips→grouped integers), and displays. Data freshness is "load-on-navigate + manual refresh" (the STATS-1 rollup is seconds-stale, which is fine for an admin dashboard; there is no casino-stats stream).

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19, Next.js 15 (App Router) — matches the existing CP.

**Primary Dependencies**: The existing `api` axios client + `token-store` + `auth-context` (`useAuth().can`); shadcn/Radix UI already in the repo (Card, Table, Tabs, Alert, Badge, Button, Tooltip, Skeleton); Tailwind 3; `lucide-react` icons. **No new runtime dependency.** Tests (recommended, not gate): existing Vitest + Testing Library.

**Storage**: None beyond in-memory React state. Access token stays in memory (token-store); nothing persisted.

**Testing**: Vitest + Testing Library for pure formatting/band logic and key components (recommended). Mandatory gate remains `tsc --noEmit` + ESLint + `next build`.

**Target Platform**: Modern browsers (CP web console) behind the Caddy reverse proxy; backend at the configured API base.

**Project Type**: Web frontend (single Next.js app) consuming a fixed Spring backend (STATS-1).

**Performance Goals**: One GET per surface; usable render immediately after the single fetch; per-section skeletons so a slow response never blanks the whole page/tab (FR — progressive loading).

**Constraints**: No client-side stat computation (FR-015); reuse the one `api` instance + refresh, no second networking path (FR-004); money/counters are BIGINT `number` (guard >2^53 like economy); `null` = "not computable", never rendered as 0 (FR-016); single permission node `permission.casino.stats` (verified in `WEB_API.md`).

**Scale/Scope**: Read-only slice. 2 GET endpoints, 1 new route, 1 new tab, 1 nav restructure. No writes (the `POST .../rebuild` endpoint is intentionally not surfaced — out of scope per spec).

**Cross-repo dependency (RESOLVED)**: The STATS-1 admin endpoints are documented as generated from real backend code in `WEB_API.md` (Slice 012, "Casino-Stats (Admin)"):
`GET /api/web/casino/stats/server` → `ServerCasinoStatsResponse`, `GET /api/web/casino/stats/players/{uuid}` → `AdminPlayerCasinoStatsResponse`, both gated by `aud=STAFF` + `permission.casino.stats`. Nothing to add backend-side.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Backend Contract Fidelity | ✅ PASS | DTOs copied 1:1 from `WEB_API.md` Slice 012; endpoints + `permission.casino.stats` node + units (BIGINT, bps, hundredths, epochMs, `null`=not computable) taken from the doc (research R1). The server contract has **no** player-attributed "biggest wins" leaderboard, so none is invented — the page shows only the per-game aggregates the contract returns (research R2). **§I file-location note**: the DTOs live in a per-feature `src/lib/api/casino-types.ts` rather than the monolithic `src/lib/api/types.ts` named in §I; this is the established API-layer pattern (cf. `economy-types.ts`, `001-frontend-economy`) and satisfies §I's intent (DTOs explicitly typed in the API layer, nothing invented). |
| II. Type Safety & Build Integrity | ✅ PASS | Explicit interfaces; nullability modeled precisely (`realRtpBps`, `hitRateBps`, activity times, game-specific fields are `number \| null`); no `any`. Gate = green `tsc --noEmit`. |
| III. Security & Auth Hygiene | ✅ PASS | Reuses the memory token + single-flight refresh via the one `api` instance; no new fetch/axios path; 401 handled by the client, 403 → friendly `forbidden` state (`isForbidden`); UI gating is `useAuth().can(PERMISSION_CASINO_STATS)` convenience only — STATS-1 is authoritative. No secrets. |
| IV. Centralized, Layered Architecture | ✅ PASS | New `casinoApi` (`lib/api/casino.ts`) wraps the shared `api`; paths in `endpoints.ts`; DTOs in `lib/api/casino-types.ts`; hooks mirror `use-roles` (status + reload). No component calls raw HTTP. |
| V. Consistent UI & UX System | ✅ PASS | Reuses Card/Table/Alert/Badge/Tabs/Button/Skeleton; server page mirrors the Economy page layout; player tab uses the existing `canEconomy`-style gated Tabs pattern; proactive forbidden/empty/error/not-computable states. No new design language. |

**Quality gate (constitution §Quality Gates)**: `tsc --noEmit` + ESLint + `next build` must pass. Tests recommended for `casino/format.ts` (bps→%, hundredths→×, chip grouping, RTP-band classification) and the RTP table + forbidden/empty states — not the mandatory gate.

**Violations / Complexity**: None that require a constitution waiver. One **shared-file change** is required by the access-gating clarification and is tracked below (Complexity Tracking): the sidebar/command-menu nav filter must show the Economy parent when the user can see **at least one** of its children (so a `casino.stats`-only holder still reaches the Casino page). This extends existing render logic; it does not weaken any principle.

## Project Structure

### Documentation (this feature)

```text
specs/003-admin-casino-stats/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output — contract + reuse decisions
├── data-model.md        # Phase 1 output — wire DTOs + client state models
├── contracts/
│   ├── casino-types.ts  # TS types 1:1 from WEB_API.md Slice 012
│   └── casino-api.md     # Per-endpoint request/response/errors
├── quickstart.md        # Phase 1 output — run + verify steps
└── tasks.md             # Phase 2 output (/speckit-tasks — NOT created here)
```

### Source Code (repository root) — planned additions, matching existing conventions

```text
src/
├── lib/
│   ├── config.ts                      # + PERMISSION_CASINO_STATS = "permission.casino.stats" (edit)
│   ├── api/
│   │   ├── endpoints.ts               # + casino group (server, playerStats, rebuild) (edit)
│   │   ├── casino-types.ts            # NEW — DTOs from contracts/casino-types.ts
│   │   └── casino.ts                  # NEW — casinoApi: getServerCasinoStats/getPlayerCasinoStats
│   └── casino/
│       └── format.ts                  # NEW — bpsToPercent, hundredthsToMultiplier, formatChips,
│                                      #        classifyRtpBand, sinkSource labelling (pure)
├── hooks/
│   ├── use-server-casino-stats.ts     # NEW — single-fetch: status loading/ready/forbidden/error + reload
│   └── use-player-casino-stats.ts     # NEW — same shape, by uuid
├── components/casino/                 # NEW feature folder (mirrors components/economy)
│   ├── casino-summary-cards.tsx       # handle / payout / house profit + signed chip sink/source
│   ├── casino-rtp-table.tsx           # per-game real RTP vs target + in-band/out-of-band indicator
│   ├── casino-popularity.tsx          # per-game volume(handle), unique players, plays
│   ├── casino-biggest-wins.tsx        # per-game bestSpinWin / highestCashoutMult (NOT a leaderboard)
│   ├── casino-anomalies.tsx           # flagged rows (rtpDeviationFlagged) + server-level note
│   ├── casino-stats-panel.tsx         # net-first block, reused for total + each game (player tab)
│   ├── player-casino-tab.tsx          # mounted into the player detail Tabs
│   └── casino-states.tsx             # shared forbidden / empty / error / loading-skeleton pieces
└── app/(protected)/
    └── economy/casino/page.tsx        # NEW — server-wide casino page
# edits:
#   src/app/(protected)/players/[uuid]/page.tsx  — add gated "Casino" tab (canCasino pattern)
#   src/components/app-shell/nav-items.ts         — Economy becomes parent + Casino child
#   src/components/app-shell/app-sidebar.tsx      — parent visible when any child visible
#   src/components/app-shell/command-menu.tsx     — include visible children in the command list
```

**Structure Decision**: Single Next.js app; casino code lives in the established layers (`lib/api`, `lib/<feature>`, `hooks`, `components/<feature>`, `app/(protected)`), one-for-one mirroring the `001-frontend-economy` slice. No new architectural layer, no new runtime dependency.

## Phase 0 — Research (complete)

All unknowns resolved in [research.md](./research.md): R1 STATS-1 admin contract (endpoints, DTOs, units, nullability); R2 "biggest wins" scope (per-game aggregates only, no leaderboard); R3 freshness (on-navigate + manual refresh, no SSE); R4 access gating (casino.stats-only reveals the Economy category → nav filter enhancement); R5 number formatting (bps/hundredths/chips + >2^53 guard); R6 reuse map (api client, errors `isForbidden`, hook + tab + forbidden-state patterns); R7 game enum handling (render any `game`, extras only for CRASH/SLOTS); R8 rebuild endpoint (out of scope, not surfaced).

## Phase 1 — Design & Contracts (complete)

- [data-model.md](./data-model.md) — wire DTOs (Server/Admin stats blocks) + client-only view-status models + validation/nullability rules + formatting mapping.
- [contracts/casino-types.ts](./contracts/casino-types.ts) — TS types 1:1 from `WEB_API.md` Slice 012.
- [contracts/casino-api.md](./contracts/casino-api.md) — per-endpoint method/path/auth/response/errors.
- [quickstart.md](./quickstart.md) — run + end-to-end verification steps (both surfaces, all states).
- Agent context (`CLAUDE.md`) updated to point at this plan.

## Open Edge Cases (surface before `/speckit-tasks`)

- **Zero handle → RTP `null`**: render "nicht berechenbar", never 0 %. Same for any `null` metric (avg cashout, hit rate at 0 plays, activity times with no activity).
- **Unknown `game` value**: render a generic stats block for games other than CRASH/SLOTS; show game-specific rows only where the corresponding fields are non-null.
- **Player with no casino activity**: `AdminStatsBlock` is all-zero / null times → show an explicit empty state, not an error (endpoint returns 200).
- **Nav parent with a forbidden own-page**: a `casino.stats`-only user sees the "Wirtschaft" category (because Casino is visible) but lacks `economy.read`; clicking the parent's own `/economy` page must fall to that page's existing `forbidden` Alert — no broken page.
- **BIGINT > 2^53**: server-wide chip totals could be large; reuse the economy `isAmountExact` guard / grouping approach and flag inexact values rather than silently rounding.
- **Admin-only fields absent**: if STATS-1 returns no streak/nudge fields (today only `anomalyFlag` is defined), the admin-only section renders nothing — never a blank labelled slot.

## Complexity Tracking

No constitution violations require justification. One shared-file change is tracked for review:

| Addition | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Nav filter shows the Economy parent when ≥1 child is visible (`app-sidebar.tsx` + `command-menu.tsx`) | Access clarification: holding `permission.casino.stats` alone MUST reveal the Economy category and the Casino page even without `permission.economy.read` (spec FR-017, US3 AS5) | A top-level "Casino" nav item bypasses the shared render change, but the spec fixes placement **inside** the Economy menu; gating the whole category on `economy.read` would hide the Casino page from a legitimate casino-stats holder |

## Definition of Done

- `tsc --noEmit`, ESLint, `next build` all green (mandatory gate).
- Recommended tests green: `casino/format.ts` (bps→%, hundredths→×, chip grouping + >2^53 guard, RTP-band classify); RTP table (in-band/out-of-band/not-computable); forbidden + empty states.
- Server page and player tab verified end-to-end against a running backend (or the documented quickstart steps), including: staff **with** node sees data; staff **without** node sees the clean no-access state on both surfaces (incl. direct navigation); casino-stats-only staff still see the Economy category and Casino page.
- No duplication: reused `api` layer + token-store/refresh, `isForbidden`/`describeApiError`, Card/Table/Alert/Badge/Tabs, and the existing tab-gating pattern.
- `permission.casino.stats` added to `config.ts`; no stat computed client-side (values map directly to STATS-1 response fields).
```
