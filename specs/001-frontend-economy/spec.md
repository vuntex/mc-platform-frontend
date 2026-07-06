# Feature Specification: Economy Web Interface

**Feature Branch**: `001-frontend-economy`

**Created**: 2026-07-01

**Status**: Draft

**Input**: User description: "Economy part of the web interface — player economy tab + server-wide economy page (incl. transaction detail page), all with live updates. One slice covering both sides."

## Clarifications

### Session 2026-07-01

- Q: Is this economy slice strictly read/observe, or does it include economy write actions? → A: Read-only / observe — no balance edits, grants, or transaction reversals in this slice.
- Q: Who should see the server-wide Economy page vs. the per-player Economy tab? → A: Server-wide page is gated behind a separate/elevated permission; the per-player tab uses the basic economy-read permission (exact node names verified at plan, OVP-002). **[Superseded at plan]** Backend verification found only a single node `permission.economy.read` gating all economy endpoints; per decision, both views use that single node for now, with a richer permission list to follow later (see OVP-002 / FR-022).
- Q: Target latency for live updates to appear (SC-004)? → A: Within 5 seconds.
- Q: Default page size for history and server feed "load more" paging? → A: 50 entries per page.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Player Economy Tab (Priority: P1)

A staff member opens an individual player's page and selects a new **Economy** tab. They
immediately see every balance the player holds — one row per currency, each showing the
currency's name/symbol and the amount formatted to that currency's defined precision. Below the
balances they see the player's transaction history, newest first, which they can page through
("load more") and narrow by currency and transaction type. While the tab is open, new activity
for that player appears automatically without a manual refresh.

**Why this priority**: This is the most common day-to-day need — investigating a single player's
funds and recent activity — and it extends an already-existing player page, so it delivers
standalone value first.

**Independent Test**: Open any player with economy activity, confirm balances render with correct
precision, page through history, apply currency/type filters, and observe a new transaction appear
live while the tab stays open.

**Acceptance Scenarios**:

1. **Given** a player with multiple currency balances, **When** the Economy tab is opened, **Then**
   each balance is listed with its currency name/symbol and an amount formatted to that currency's
   precision.
2. **Given** a player with no balances and no history, **When** the tab is opened, **Then** an
   empty, intact state is shown (no error, no broken layout).
3. **Given** a player with more history than one page, **When** "load more" is used, **Then** the
   next page is appended seamlessly with no gaps or duplicates, newest-first ordering preserved.
4. **Given** the history is filtered by a currency and/or type, **When** the filter is applied,
   **Then** only matching entries are shown and pagination continues to respect the filter.
5. **Given** the tab is open, **When** a new transaction occurs for that player, **Then** the view
   updates to reflect it within 5 seconds without a manual refresh.

---

### User Story 2 - Server-Wide Economy Page (Priority: P2)

A staff member with the economy-read permission opens a new top-level **Economy** page showing a
server-wide transaction feed, newest first. Each row shows who the transaction concerns (player
name) and, for transfers, the counterparty — without any additional lookup. They can narrow the
feed by currency, type, and source. A live ticker reflects new server-wide activity as it happens.
Clicking any row opens that transaction's detail page. Staff without the economy-read permission do
not see the page (or its navigation entry) and receive a clean "no permission" state if they reach
it directly.

**Why this priority**: Gives operators a server-wide audit/overview view. It builds on the same
data primitives as the player tab but serves a broader monitoring need, so it follows P1.

**Independent Test**: Open the Economy page, confirm the feed lists transactions newest-first with
player names and transfer counterparties shown inline, apply currency/type/source filters, observe
the live ticker update, and click a row to reach its detail page.

**Acceptance Scenarios**:

1. **Given** server-wide activity exists, **When** the page is opened, **Then** transactions are
   listed newest-first with the relevant player name shown per row.
2. **Given** a transfer transaction in the feed, **When** it is displayed, **Then** the counterparty
   is shown directly from the feed entry with no extra per-row fetch.
3. **Given** filters for currency, type, and source, **When** any are applied, **Then** the feed
   shows only matching entries and pagination continues to respect the filters.
4. **Given** the page is open, **When** new server-wide activity occurs, **Then** the live ticker
   reflects it within 5 seconds.
5. **Given** a transaction row, **When** it is clicked, **Then** the corresponding transaction
   detail page opens.

---

### User Story 3 - Transaction Detail & Lookup (Priority: P3)

A staff member opens a single transaction's detail page — either by clicking a feed row or by
searching for a transaction ID directly. The page presents who/when/which currency/what amount in a
clear layout. A simple transaction (one side) shows a single entry; a transfer shows both sides
(sender and receiver, both names, direction made obvious). Searching an unknown ID yields a clean
"not found" state rather than an error wall.

**Why this priority**: Completes the drill-down and direct-lookup workflow. It depends on the same
transaction data and is reachable from Story 2, so it is sequenced last while still independently
testable via direct ID lookup.

**Independent Test**: Navigate to a known simple transaction and a known transfer by ID, confirm
each renders correctly, then search a non-existent ID and confirm a clean not-found state.

**Acceptance Scenarios**:

1. **Given** a simple (single-side) transaction, **When** its detail page opens, **Then** one entry
   is shown with who/when/currency/amount.
2. **Given** a transfer transaction, **When** its detail page opens, **Then** both sides are shown
   with both player names and a clear direction (who sent, who received).
3. **Given** a transfer whose opposite side is inconsistently absent, **When** its detail page
   opens, **Then** the available side renders cleanly without crashing.
4. **Given** the transaction lookup, **When** a valid ID is entered, **Then** that transaction's
   detail page opens; **When** an unknown ID is entered, **Then** a clean not-found state is shown.
5. **Given** a transaction carrying additional raw metadata, **When** the detail page opens, **Then**
   the metadata is displayed in a readable form when present and omitted gracefully when absent or
   unparseable.

---

### Edge Cases

- **Empty player**: no balances and/or no history → empty but intact UI, never a broken or error
  layout.
- **Missing player name**: an entry without a resolvable name → a sensible fallback (e.g., the
  identifier) rather than a blank or crash.
- **Missing currency symbol**: a currency with no symbol → fall back to its name/code; amount still
  renders.
- **Very large amounts**: amounts whose smallest-unit value exceeds the safe integer range MUST
  still display exactly and correctly (no rounding, no precision loss, no scientific notation).
- **Money formatting**: amounts are always presented using the currency's defined precision; values
  are never computed or rounded via floating-point arithmetic.
- **One-leg transfer**: a transfer with only one side present renders the present side cleanly.
- **Unknown transaction ID**: clean not-found state.
- **Very long lists**: large histories/feeds remain responsive and navigable via paging.
- **Live update ordering**: out-of-order or stale live frames MUST NOT roll a balance/state
  backward; older versions are discarded in favor of the latest known state.
- **Connection loss**: if the live stream drops, it reconnects automatically; any activity missed
  during the gap is recovered through the normal read/refresh path (no reliance on stream replay).
- **Authorization**: a not-authenticated condition routes into the existing refresh/login flow; a
  not-permitted condition shows a clean "no permission" state instead of an error wall.

## Requirements *(mandatory)*

### Functional Requirements

**Player Economy Tab**

- **FR-001**: System MUST present a player's balances, one per currency, each with the currency's
  name/symbol and an amount formatted to that currency's defined precision.
- **FR-002**: System MUST present the player's transaction history newest-first, paginated via a
  "load more" cursor mechanism (default 50 entries per page) that pages without gaps or duplicates.
- **FR-003**: Users MUST be able to filter the player's history by currency and by transaction type,
  with pagination respecting the active filters.
- **FR-004**: System MUST update the open player tab as new activity occurs for that player, within
  5 seconds and without a manual refresh.

**Server-Wide Economy Page**

- **FR-005**: System MUST present a server-wide transaction feed newest-first, paginated via the same
  cursor mechanism (default 50 entries per page).
- **FR-006**: Users MUST be able to filter the server feed by currency, transaction type, and source.
- **FR-007**: System MUST display, for each feed row, the relevant player name and — for transfers —
  the counterparty, using only data already present in the feed entry (no extra per-row lookup).
- **FR-008**: System MUST update the server feed via an unfiltered live ticker, reflecting new
  activity within 5 seconds.
- **FR-009**: Users MUST be able to open a transaction's detail page by selecting its row in the feed.

**Transaction Detail & Lookup**

- **FR-010**: System MUST present a transaction detail view showing who/when/which currency/what
  amount in a clear layout.
- **FR-011**: System MUST render a single-side transaction as one entry and a transfer as two sides
  (sender and receiver, both names, with direction made explicit).
- **FR-012**: System MUST render a transfer that is missing its opposite side without crashing.
- **FR-013**: Users MUST be able to look up a transaction by its ID and reach its detail page; an
  unknown ID MUST produce a clean not-found state.
- **FR-014**: System MUST display a transaction's additional raw metadata in a readable form when
  present, and omit it gracefully when absent or unparseable.

**Cross-Cutting**

- **FR-015**: System MUST format all monetary values using the currency's defined precision and MUST
  NOT perform floating-point arithmetic on amounts. Values within the safe-integer range MUST display
  exactly. Values beyond the safe-integer range MUST be detected and rendered without silent precision
  loss (never silently mis-rounded); if the backend confirms such values are reachable, the economy
  client MUST parse money fields as bigint/string to preserve exactness.
- **FR-016**: System MUST resolve player names for live events via a client-side name lookup (cached
  per identifier) rather than re-fetching a name for every event.
- **FR-017**: System MUST discard stale/out-of-order live updates so a newer known state is never
  overwritten by an older one (per player+currency).
- **FR-018**: System MUST automatically reconnect a dropped live stream and recover any missed
  activity through the normal read path (no reliance on stream replay).
- **FR-019**: On a not-authenticated condition, system MUST route into the existing session
  refresh/login flow; on a not-permitted condition, system MUST show a clean "no permission" state.
- **FR-020**: All economy data access MUST go through the existing centralized API layer and its
  established session/refresh handling — no separate, parallel networking path.
- **FR-021**: This slice is read/observe only. System MUST NOT provide economy write actions
  (balance edits, grants/deductions, or transaction reversals); such actions are out of scope.
- **FR-022**: System MUST gate both the player Economy tab and the server-wide Economy page behind
  the economy-read permission (`permission.economy.read` — the single node the backend enforces for
  all economy endpoints). Navigation entries and the server-wide page MUST be hidden from users
  lacking it, and direct access MUST yield the "no permission" state. (The earlier two-tier
  intent is deferred: a richer permission list may be introduced later and would revise this; see
  Clarifications and plan.) The player Economy tab MUST likewise be hidden from users lacking the
  permission, with the "no permission" state as the fallback for direct access. Client-side gating
  remains convenience only — the backend is authoritative.

### Key Entities *(include if feature involves data)*

- **Currency**: A unit of value with a name, optional symbol, and a defined display precision.
- **Balance**: A player's holding of one currency, expressed in the currency's smallest unit and
  displayed at the currency's precision.
- **Transaction**: A recorded economy event identified by an ID, of a type (e.g., single vs.
  transfer) and a source, carrying timing, currency, amount, optional raw metadata, and an ordering
  marker used to detect stale live updates.
- **Transaction Entry / Leg**: One side of a transaction (who, direction, amount); a single
  transaction has one, a transfer has two (with the counterparty identifiable from the entry).
- **Player Reference**: The identity associated with balances/transactions, resolvable to a display
  name via a lookup cache.
- **Live Event**: A streamed update describing new economy activity, carrying enough identity and
  ordering information to update views and reject stale frames.

## Open Verification Points *(RESOLVED during `/speckit-plan` — verified against real backend code)*

Both points were verified against `ECO_API.md` and the actual Spring backend source
(`mc-platform-backend`). Outcomes recorded here per constitution Principle I (Backend Contract
Fidelity). Details and citations live in `plan.md` / `research.md`.

- **OVP-001 — Player history path & auth regime → RESOLVED**: Verified there is **no** JWT-secured
  web endpoint for a single player's history; only the ungated plugin path
  `GET /api/players/{uuid}/economy/history` exists (no auth, no permission check in code).
  **Decision**: mirror it as a JWT-secured web endpoint `GET /api/web/economy/players/{uuid}/history`
  gated by `permission.economy.read` (a backend addition), so the player tab uses one consistent auth
  regime. **Status: IMPLEMENTED** — the backend endpoint now exists (`requireEconomyRead`; params
  `currency`, `type`, `before`, `limit`; returns `EconomyHistoryResponse` with `player` set). The
  player Economy tab consumes this web path.
- **OVP-002 — Permission node → RESOLVED**: Verified a **single** node `permission.economy.read`
  gates **all** web economy endpoints (balances, server history, transaction detail, SSE); there is
  **no** separate elevated node. **Decision**: use the single node to gate both the player tab and
  the server-wide page for now (FR-022 relaxed). A richer permission list may be introduced later.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of displayed balances and transaction amounts match the currency's defined
  precision with zero rounding or precision-loss defects; amounts beyond the safe-integer range are
  either displayed exactly or clearly flagged, never silently mis-rounded.
- **SC-002**: A staff member can locate a specific player's current balance for a given currency in
  under 30 seconds from opening the player page.
- **SC-003**: Paging through history or the server feed loads the next page and appends it without
  gaps, duplicates, or reordering in 100% of trials.
- **SC-004**: New activity becomes visible in an open player tab and in the server ticker within 5
  seconds of occurring, without a manual refresh.
- **SC-005**: For transfers, the counterparty is visible directly in the feed with no additional
  per-row request.
- **SC-006**: All defined edge cases (empty player, missing name, missing symbol, one-leg transfer,
  unknown ID, oversized amounts, stream reconnect, stale frame) render without crashes or broken
  layouts in 100% of trials.
- **SC-007**: A transaction can be reached by direct ID lookup, and an unknown ID produces a clean
  not-found state in 100% of trials.
- **SC-008**: Not-authenticated conditions consistently route into the existing session flow and
  not-permitted conditions consistently show the "no permission" state — never a raw error wall.

## Assumptions

- The authoritative backend reference for this slice is `ECO_API.md` (endpoints, DTOs, enums, error
  codes, formatting helper). It is treated as the source of truth and will be consulted/verified at
  planning time; detailed wire shapes are intentionally deferred to `/speckit-plan` and not invented
  here.
- The existing frontend auth foundation (centralized API client, in-memory access token, silent
  refresh on app start, single-flight refresh) already exists and will be reused by the economy data
  layer.
- Existing UI conventions (the established component system and styling approach) apply; the player
  page already exists and gains a new tab.
- Permission gating in the UI is a convenience only; the backend remains authoritative for access.
- "Newest-first", cursor-based "load more" paging is the intended history/feed pattern for both the
  player tab and the server page.
- This slice covers both the player economy tab and the server economy page (including the
  transaction detail page) together, with live updates on both. It is read/observe only; economy
  write actions (balance edits, grants/deductions, transaction reversals) are out of scope.
- A single permission node (`permission.economy.read`) gates all economy views for now (verified;
  see OVP-002). A richer permission list may be introduced later.
- Default "load more" page size is 50 entries for both the player history and the server feed.
- Live updates are expected to appear within 5 seconds of the underlying activity.
- Live updates carry an ordering marker that the client uses to reject stale frames; missed activity
  during a disconnect is recovered through normal reads rather than stream replay.

## Dependencies

- Existing frontend auth/session foundation (centralized API layer + refresh handling).
- The existing player page (host for the new Economy tab).
- The backend economy API as described in `ECO_API.md`, subject to the Open Verification Points
  above.
