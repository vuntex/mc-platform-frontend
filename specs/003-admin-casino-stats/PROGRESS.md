# Implementation Progress: Admin Casino Stats (CP)

**Branch**: `003-admin-casino-stats` · **Status**: Implemented (30/31 tasks; T030 live-backend E2E pending) · **Date**: 2026-07-12

Read-only staff consumer of the STATS-1 admin read-model. No stats computed in the frontend — only display formatting + the RTP deviation indicator, compared against the backend-supplied tolerance band. All data flows through the existing CP API client (`aud:"staff"`, single-flight refresh). No new runtime dependency; no new design language.

## What shipped

**Server-wide page** — `/economy/casino` (new route under the Economy category)
- Summary cards: handle, payout, house profit + signed chip **sink/source** framing.
- Per-game **real RTP vs target** table with in-tolerance / außerhalb-Band / nicht-berechenbar indicator.
- Popularity (volume, unique players, plays), biggest-win aggregates per game, anomaly list (RTP-flagged games).
- States: loading, empty (no activity), error (retry), **permission-denied** (clean `permission.casino.stats` message — no broken page), manual refresh control.

**Per-player tab** — `Casino` tab on `players/[uuid]` (lookuppable for any player)
- Net-first total panel + per-game panels (Crash: highest/avg cashout, busts; Slots: best line win).
- Activity (first/last, most-played) + admin-only anomaly signal.
- Same loading/empty/error/forbidden states + manual refresh.

**Access gating** — `permission.casino.stats` alone gates both surfaces (independent of `economy.read`). Sidebar + command palette now show a parent category when ≥1 child is visible, so a casino-stats-only holder still reaches the Casino page. Backend remains authoritative (403 → clean state).

## Files

- New: `src/lib/api/casino-types.ts`, `src/lib/api/casino.ts`, `src/lib/casino/format.ts`,
  `src/hooks/use-server-casino-stats.ts`, `src/hooks/use-player-casino-stats.ts`,
  `src/components/casino/*` (states, summary-cards, rtp-table, popularity, biggest-wins, anomalies, stats-panel, player-casino-tab),
  `src/app/(protected)/economy/casino/page.tsx`, plus co-located `*.test.tsx`/`*.test.ts`.
- Edited: `src/lib/config.ts` (+`PERMISSION_CASINO_STATS`), `src/lib/api/endpoints.ts` (+`casino` group),
  `src/components/app-shell/nav-items.ts` (Economy → parent + Casino child),
  `src/components/app-shell/app-sidebar.tsx` + `command-menu.tsx` (parent-visible-when-child-visible),
  `src/app/(protected)/players/[uuid]/page.tsx` (gated Casino tab).

## Quality gates (all green)

- `tsc --noEmit` — 0 errors.
- ESLint — 0 warnings/errors.
- `next build` — succeeds; `/economy/casino` prerendered (7.42 kB).
- `vitest run` — 105/105 tests pass (incl. 8 new casino test files: formatter/band logic, RTP-table indicator, summary sink/source, per-player lookup + empty, stats-panel game specifics, forbidden path, nav gating).

## Follow-up

- **T030**: end-to-end verification against a running STATS-1 backend (both surfaces, all states, casino-stats-only holder) — see `quickstart.md`.
- If STATS-1 later adds server-wide biggest-win leaderboard or player streak/nudge fields, extend `casino-types.ts` 1:1 and surface them (leaderboard on the server page; streaks in the player tab's admin-only section).
