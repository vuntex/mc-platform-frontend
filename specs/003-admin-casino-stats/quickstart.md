# Quickstart: Admin Casino Stats

## Prerequisites

- `mc-platform-backend` running with the STATS-1 admin endpoints (Slice 012) available at `/api/web/casino/stats/**`.
- A staff account that can obtain an `aud:"staff"` token via the CP central-auth flow.
- Two test staff identities: one **with** `permission.casino.stats`, one **without** (to verify gating). Optionally a third with `casino.stats` but **not** `economy.read` (to verify the Economy category still appears).

## Run

```bash
npm install       # no new runtime deps expected for this feature
npm run dev       # Next.js dev server
```

## Verify — server-wide page (`/economy/casino`)

1. Sign in as staff **with** `permission.casino.stats`.
2. In the sidebar, open **Wirtschaft → Casino** (or go directly to `/economy/casino`).
3. Confirm:
   - Summary cards: total handle, total payout, house profit — plus the signed **chip sink/source** framing.
   - **RTP table**: per game, real RTP vs target RTP with an **in tolerance / außerhalb Band** badge; a game with `handle=0` shows **nicht berechenbar**, not 0 %.
   - Popularity: per-game handle (volume), unique players, plays.
   - Biggest wins: per-game `bestSpinWin` (Slots) / `highestCashoutMult` (Crash) — no player leaderboard.
   - Anomalies: rows with `rtpDeviationFlagged` are listed/flagged.
4. Click **Aktualisieren** (manual refresh) → data refetches; no polling/stream in the network tab.

## Verify — per-player tab (`players/{uuid}` → Casino)

1. Open any player's detail page as staff **with** the node; select the **Casino** tab.
2. Confirm **net-first**: total net first, then per-game net + handle, payout, plays, hit rate, biggest win.
3. Game-specific: Crash shows highest/avg cashout + busts; Slots shows best win; null game-specific fields render as "—" / omitted.
4. Activity: first/last activity + most-played game. A player with no activity shows an **empty** state (not an error).
5. Admin-only: `anomalyFlag` (and any future streak/nudge fields the contract returns) appear here only.
6. Look up a **different** player by UUID → their stats load (not the acting user's).

## Verify — access gating (no broken pages)

1. As staff **without** `permission.casino.stats`: the **Casino** nav entry and the player **Casino** tab are hidden.
2. Deep-link directly to `/economy/casino` → clean **Keine Berechtigung** state naming `permission.casino.stats`; the CP shell stays intact.
3. (If available) as staff with `casino.stats` but **not** `economy.read`: the **Wirtschaft** category and its **Casino** child are still visible and reachable.
4. Let the access token expire → a gated call triggers the normal silent refresh / re-auth, not a casino-specific error.

## Quality gate

```bash
npm run typecheck   # tsc --noEmit — zero errors
npm run lint        # ESLint — no errors
npm run build       # next build — succeeds
npm run test        # (recommended) casino/format + RTP-band + forbidden/empty states
```
