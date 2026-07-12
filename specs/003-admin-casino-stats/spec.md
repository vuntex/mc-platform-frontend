# Feature Specification: Admin Casino Stats (Control Panel)

**Feature Branch**: `003-admin-casino-stats`

**Created**: 2026-07-12

**Status**: Draft

**Input**: User description: "Admin-Casino-Stats im Control Panel (cp.xenoria.de). Reiner Staff-Consumer des STATS-1-Read-Models — zeigt Casino-Kennzahlen serverweit und pro Spieler. KEINE Stats-Berechnung im Frontend; alle Zahlen kommen aus den STATS-1-Admin-Endpoints (aud:\"staff\" + Permission-Node)."

## Overview

The Control Panel (CP) gains a **staff-facing, read-only view of casino statistics** sourced entirely from the STATS-1 admin read-model. Two surfaces are added:

1. **Server-wide casino stats** — a new page inside the CP's existing **Economy** category, because the server-wide casino figures are a filtered view of the same underlying economy-event store and therefore belong to Economy in the information architecture.
2. **Per-player casino stats** — a new **tab** on the existing player detail view, lookuppable for any player (support / moderation), not just the acting staff member.

All figures come from the STATS-1 admin endpoints (`/api/web/casino/stats/**`), which require an `aud:"staff"` token **plus** the `permission.casino.stats` node. The frontend performs **no statistics computation** — it only fetches, formats (e.g. basis-points → percent, hundredths → multiplier), and displays. The backend is the sole authority for both the numbers and the access decision.

## Clarifications

### Session 2026-07-12

- Q: Who should be able to reach the server-wide Casino page, given it sits under the Economy category (nav gated by `permission.economy.read`) but the endpoint only enforces `permission.casino.stats`? → A: `casino.stats` alone suffices — the page is reachable by any holder of `casino.stats` even without `economy.read`; the Economy category becomes visible when the user can see at least one of its items.
- Q: How should the casino stats surfaces stay current? → A: Load on navigation plus a manual refresh control; no polling and no live streaming (STATS-1 exposes no casino-stats SSE).
- Q: How should the chip sink/source figure (house profit = handle − payout) be framed on the server page? → A: Show both framings — the signed economy sink/source effect (positive = chips removed / sink, negative = chips added / source) and the house-profit figure.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Server-wide casino integrity & tuning view (Priority: P1)

A staff member responsible for economy tuning opens the **Economy → Casino** page in the CP to see, at a glance, how the casino is affecting the server economy and whether each game is paying out within its configured target band.

**Why this priority**: The real-RTP-per-game-vs-target signal is the central tuning and integrity purpose of the whole feature. Delivered alone it already lets staff detect a misconfigured or exploited game and understand the casino's net effect on the economy. It is the smallest slice that delivers the core value.

**Independent Test**: Sign in as staff holding `permission.casino.stats`, navigate to the Casino page in the Economy category, and confirm the page renders server-wide handle / payout / house profit, per-game real RTP against target RTP with a clear in-band / out-of-band indicator, game popularity, and any anomaly flags — all populated from the STATS-1 server endpoint.

**Acceptance Scenarios**:

1. **Given** a staff user with `permission.casino.stats`, **When** they open the Casino page in the Economy category, **Then** they see total stake volume (handle), total payout, the house-profit figure (handle − payout), and its signed chip sink/source framing (positive = chips removed from the economy, negative = chips added) for the whole server.
2. **Given** the server stats are loaded, **When** a game's real RTP deviates from its target RTP by more than the configured tolerance band, **Then** that game is visibly flagged as "out of band"; otherwise it is shown as "in tolerance".
3. **Given** a game with zero handle, **When** its real RTP cannot be computed, **Then** the UI shows a clear "not computable" state rather than a wrong or zero value.
4. **Given** the server stats are loaded, **When** the staff user reviews game popularity, **Then** they see per-game volume (handle), unique players, and play counts.
5. **Given** the house-profit figure on this page, **When** it is compared against the rest of the Economy view, **Then** it is consistent because both are derived from the same economy-event source.

---

### User Story 2 - Per-player casino lookup for support & moderation (Priority: P2)

A support or moderation staff member investigating a specific player opens that player's detail view and switches to the **Casino** tab to see an honest, net-first breakdown of that player's casino activity and any admin-only signals.

**Why this priority**: This is the day-to-day support/moderation workflow. It depends on the same auth/gating and data client as US1 but targets an individual, adding investigative value once the server-wide view exists.

**Independent Test**: Open any player's detail view as staff holding `permission.casino.stats`, select the Casino tab, and confirm total net + per-game net, handle, payout, plays, hit rate, biggest single win, game-specific figures (Crash: highest/average cashout, busts; Slots: best line win), activity (first/last, most-played), and any admin-only analysis metrics the STATS-1 contract returns.

**Acceptance Scenarios**:

1. **Given** a staff user with `permission.casino.stats` on a player detail view, **When** they open the Casino tab, **Then** they see the player's total net first, followed by per-game net, plus handle, payout, number of plays, hit rate, and biggest single win.
2. **Given** the player has Crash activity, **When** the Crash game block is shown, **Then** it includes highest cashout multiplier, average cashout multiplier, and bust count; **Given** Slots activity, **Then** the Slots block includes best line/spin win.
3. **Given** the player has casino activity, **When** the tab loads, **Then** first-activity and last-activity times and the most-played game are shown; **Given** no activity, **Then** zeroed/empty states are shown (not an error).
4. **Given** the STATS-1 admin contract returns admin-only analysis/nudge metrics (e.g. streaks) or an anomaly flag for the player, **When** the tab renders, **Then** those admin-only fields are displayed here — and they never appear on the player-facing casino UI.
5. **Given** any player UUID, **When** staff look up that player, **Then** the Casino tab shows that player's stats (not only the acting staff member's own).

---

### User Story 3 - Clean access gating for staff without the node (Priority: P3)

A staff member who is signed in but does **not** hold `permission.casino.stats` must never see a broken page. Route entry points and tab visibility are gated, and any direct navigation to a gated surface yields a clear, explanatory no-access state.

**Why this priority**: Correct, graceful handling of the missing-permission case protects trust in the console and prevents confusing errors, but it is a hardening layer on top of the two value-delivering stories.

**Independent Test**: Sign in as staff **without** `permission.casino.stats`; confirm the Casino entry in the Economy category and the Casino tab on player detail are hidden, and that deep-linking directly to either surface renders an explanatory no-access state (driven by the backend 403) rather than a broken or empty page.

**Acceptance Scenarios**:

1. **Given** a staff user lacking `permission.casino.stats`, **When** they view the Economy category and any player detail, **Then** the Casino page link and the Casino tab are not shown.
2. **Given** that same user, **When** they navigate directly (deep link) to the server Casino page or the player Casino tab, **Then** they see a clear no-access message, and the surrounding CP shell remains intact and usable.
3. **Given** the backend returns 403 for a gated call despite client-side gating, **When** the response arrives, **Then** the no-access state is shown (client gating is a UX affordance; the backend decision is authoritative).
4. **Given** the access/refresh token is missing or invalid (401), **When** a gated call is made, **Then** the established CP auth flow handles it (silent refresh / re-auth), not a casino-specific error.
5. **Given** a staff user who holds `permission.casino.stats` but **not** `permission.economy.read`, **When** they view the CP, **Then** the Economy category and the Casino page within it are visible and reachable (the casino-stats node alone suffices).

---

### Edge Cases

- **Zero handle / not computable**: real RTP is undefined when handle is 0; the UI must show "not computable" (the contract returns `null`), never 0% or a misleading value. The same applies to any `null` metric (e.g. average cashout with no cashed-out play).
- **Player with no casino activity**: the per-player tab shows zeroed totals and empty per-game blocks, always a 200-style success state — not a 404 or error.
- **Unknown / non-existent player UUID**: handled by the existing player detail view's not-found behavior; the Casino tab does not invent its own player-lookup.
- **Biggest wins server-wide**: the STATS-1 server contract exposes per-game aggregates (best spin win, highest cashout multiplier) but **not** a player-attributed server-wide "biggest wins" leaderboard. The page shows the per-game aggregates the contract provides and does not fabricate a leaderboard.
- **Anomaly signals**: server-wide, the contract exposes per-game RTP-deviation flags; per-player, it exposes an anomaly flag. The UI surfaces exactly what the contract returns and does not compute its own anomalies.
- **Admin-only metrics absent**: if the contract returns no streak/nudge fields for a player, the admin-only section simply shows nothing — the feature does not depend on fields that may not be present.
- **Partial win below stake**: counts as a winning play for hit rate, yet net stays negative — the display must remain honest (net-first) and not imply a profit.
- **Backend rebuild / stale projection**: server/global aggregates are computed on-read from the per-player projection; the frontend displays whatever STATS-1 returns and does not trigger or reason about projection rebuilds.

## Requirements *(mandatory)*

### Functional Requirements

**Placement & reuse**

- **FR-001**: The system MUST add a new server-wide casino stats page within the CP's existing **Economy** category (a new route/entry under Economy), reusing the Economy category's layout patterns.
- **FR-002**: The system MUST add a new **Casino** tab to the existing player detail view, reusing that view's established tab pattern.
- **FR-003**: The system MUST reuse the existing CP design system (existing component library and styling conventions); it MUST NOT introduce a new design language.
- **FR-004**: The system MUST retrieve all data through the established CP auth/API client using the `aud:"staff"` token with the existing silent-refresh behavior; it MUST NOT introduce a separate data-access path.

**Server-wide page content**

- **FR-005**: The server-wide page MUST display total stake volume (handle), total payout, and house profit (handle − payout) for the whole server, as returned by STATS-1.
- **FR-006**: The server-wide page MUST display, per game, the real RTP against the configured target RTP, with a clear indicator of whether the deviation is within tolerance or out of band, using the tolerance/flag values provided by STATS-1.
- **FR-007**: The server-wide page MUST present the casino's net chip effect on the economy using **both** framings of the same underlying house-profit value (handle − payout): (a) the signed chip sink/source effect — positive = net chips removed from the economy (sink), negative = net chips added (source), with a directional label — and (b) the house-profit figure. This presentation MUST be consistent with the rest of the Economy view, since both derive from the same economy-event source.
- **FR-008**: The server-wide page MUST display game popularity per game (volume/handle, unique players, play counts) and any anomaly / RTP-deviation flags the contract returns.
- **FR-009**: The server-wide page MUST display the biggest-win aggregates the contract provides per game (e.g. best spin win, highest cashout multiplier) and MUST NOT fabricate a player-attributed server-wide leaderboard the contract does not supply.

**Per-player tab content**

- **FR-010**: The per-player tab MUST present net-first: the player's total net, then per-game net, alongside handle, payout, number of plays, hit rate, and biggest single win.
- **FR-011**: The per-player tab MUST display game-specific figures where provided: Crash (highest cashout, average cashout, bust count) and Slots (best line/spin win), handling `null` game-specific fields as "not applicable".
- **FR-012**: The per-player tab MUST display activity information (first activity, last activity, most-played game).
- **FR-013**: The per-player tab MUST be lookuppable for **any** player (by UUID via the player detail view), not only the acting staff member.
- **FR-014**: The per-player tab MUST display admin-only analysis/nudge metrics (e.g. streaks, anomaly flag) **when and only when** the STATS-1 admin contract returns them; these metrics MUST NOT be surfaced on the player-facing casino UI.

**No client-side computation & formatting**

- **FR-015**: The system MUST NOT compute or derive casino statistics on the client; every displayed figure MUST originate from a STATS-1 admin endpoint. Permitted client work is limited to presentation formatting (e.g. basis-points → percent, hundredths → multiplier, epoch-millis → readable time, chip amounts → readable numbers).
- **FR-016**: The system MUST correctly represent "not computable" values (`null` from STATS-1, e.g. RTP with zero handle) as an explicit non-value state, never as zero or a fabricated figure.

**Access gating & error handling**

- **FR-017**: The system MUST gate the visibility of the server casino page entry and the player Casino tab on the `permission.casino.stats` node alone (client-side gating as a UX affordance only). Holding `permission.casino.stats` MUST be sufficient to reach the server casino page **without** requiring `permission.economy.read`; the Economy category MUST become visible whenever the user can see at least one of its items (so a casino-stats-only holder still sees the Economy category and the Casino page within it).
- **FR-018**: The system MUST treat the backend as authoritative for access: a 403 (missing node or wrong audience) MUST render a clear no-access state rather than a broken or empty page, even when reached by direct navigation.
- **FR-019**: The system MUST route authentication failures (401 / missing or invalid token) through the established CP auth flow (silent refresh / re-auth), not through a casino-specific error path.
- **FR-020**: When access is denied, the surrounding CP shell (navigation, other categories/tabs) MUST remain intact and usable.

**Data freshness**

- **FR-021**: Both surfaces MUST load their data on navigation (page open / tab open) and provide a manual refresh control; the system MUST NOT poll on an interval or open a live stream for casino stats (STATS-1 exposes no casino-stats streaming endpoint).

### Key Entities *(include if feature involves data)*

- **Server casino stats**: server-wide aggregate returned by the STATS-1 server endpoint — a global block (handle, total payout, house profit, plays, winning plays, hit rate, unique players, real RTP) plus a per-game list, each with target RTP, tolerance, an RTP-deviation flag, and game-specific aggregates (highest/average cashout multiplier, bust count for Crash; best spin win for Slots).
- **Player casino stats (admin view)**: per-player aggregate returned by the STATS-1 player endpoint — a total block (net, handle, total payout, plays, winning plays, hit rate, biggest win, house profit, first/last activity) plus a per-game list (per-game block, real RTP, target RTP, tolerance, RTP-deviation flag, Crash/Slots specifics) and a player-level anomaly flag. May include admin-only analysis/nudge metrics when the contract provides them.
- **Game**: the casino game a stats block applies to (e.g. Crash, Slots, Other), governing which game-specific fields are meaningful.
- **RTP band**: the pairing of real RTP, target RTP, and tolerance that determines the in-tolerance / out-of-band integrity indicator; targets and tolerances originate from STATS-1 / server configuration.
- **Access grant**: the `permission.casino.stats` node held (or not) by the acting staff member, which — together with the `aud:"staff"` audience — governs both visibility and backend authorization.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A staff member with the casino-stats permission can, from the Economy category, reach the server casino page and read per-game real-RTP-vs-target with a clear in-band / out-of-band indicator, in a single navigation step.
- **SC-002**: A staff member can look up any player's casino stats from that player's detail view in at most two actions (open player, open Casino tab), for 100% of valid players.
- **SC-003**: 100% of displayed casino figures are traceable to a STATS-1 admin endpoint, with no statistic computed on the client (verifiable by inspecting that displayed values map directly to response fields).
- **SC-004**: Staff without the casino-stats permission see a clear, explanatory no-access state 100% of the time (including on direct navigation) and never a broken page; the rest of the CP remains usable.
- **SC-005**: The house-profit / chip sink-source figure on the server casino page is consistent with the corresponding figure in the rest of the Economy view (same source), with no discrepancy.
- **SC-006**: "Not computable" metrics (e.g. RTP at zero handle) are shown as an explicit non-value in 100% of such cases, never as 0 or a fabricated number.
- **SC-007**: Admin-only analysis/nudge metrics appear only on the CP admin surfaces and never on the player-facing casino UI.

## Assumptions

- **STATS-1 contract**: The feature builds against the STATS-1 admin contract documented in `WEB_API.md` (§ "Casino-Stats (Admin, Slice 012)", `/api/web/casino/stats/**`): `GET /server` → `ServerCasinoStatsResponse`, `GET /players/{uuid}` → `AdminPlayerCasinoStatsResponse`. Money/counters are BIGINT, RTP and hit rate are in basis points, multipliers in hundredths, times in epoch-millis, and `null` means "not computable".
- **Permission node**: The authoritative gate is `permission.casino.stats` (plus `aud:"staff"`). This node is new to the frontend permission constants and will be added for client-side UX gating; the backend enforces it regardless.
- **Placement is fixed**: Server-wide stats live in the existing Economy category; per-player stats live as a new tab on the existing player detail view. No new top-level navigation category is introduced.
- **Reuse of existing infrastructure**: The existing CP auth/API client (in-memory access token, httpOnly refresh cookie, single-flight silent refresh), design system, Economy layout patterns, and player-view tab pattern are reused as-is.
- **`POST /api/web/casino/stats/rebuild` is out of scope**: it triggers a backend projection replay (a maintenance operation), not a read; this feature is a read-only consumer and does not surface or invoke it.
- **Biggest-wins server-wide**: interpreted as the per-game aggregates the server contract exposes (best spin win, highest cashout multiplier), not a separate player-attributed leaderboard, which the contract does not provide.
- **Currency unit**: casino figures are denominated in chips (BIGINT) as returned by STATS-1; the display formats chip amounts consistently with the CP's existing number/economy formatting conventions.
- **Player identity/not-found**: player existence and not-found handling are owned by the existing player detail view; the Casino tab consumes the resolved player context rather than performing its own player lookup.

## Out of Scope

- Any change to how casino statistics are calculated (this lives in STATS-1).
- Casino gameplay and casino configuration.
- The player-facing casino stats UI (STATS-2, `/api/casino/stats/me`).
- Real-money handling.
- Triggering or managing STATS-1 projection rebuilds from the CP.

## Dependencies

- STATS-1 admin read-model endpoints under `/api/web/casino/stats/**` (source of truth: `WEB_API.md`).
- The existing CP authentication/session and centralized API client (`aud:"staff"` tokens, silent refresh).
- The existing Economy category and player detail view, which host the two new surfaces.
- The `permission.casino.stats` permission node, enforced by the backend and mirrored client-side for UX gating.
