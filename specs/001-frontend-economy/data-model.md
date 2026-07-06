# Phase 1 Data Model: Economy Web Interface

**Feature**: `001-frontend-economy` | **Date**: 2026-07-01

Entities are the wire DTOs from `ECO_API.md` (authoritative — copied 1:1, not invented) plus a few
**client-only** view/state models. Backend types live in `contracts/economy-types.ts`.

## Backend DTOs (from ECO_API.md — do not redefine differently)

### Enums
- `EconomyEventType` = `CREDITED | DEBITED | SET | TRANSFER_OUT | TRANSFER_IN`
  - `amount` is always **positive**; direction is encoded in the type.
  - `CREDITED`/`TRANSFER_IN` add; `DEBITED`/`TRANSFER_OUT` subtract; `SET` sets absolute.
- `TransactionKind` = `SINGLE | TRANSFER`

### PlayerBalanceEntry
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `currencyCode` | string | no | |
| `displayName` | string | no | |
| `symbol` | string | **yes** | fall back to name/code when null |
| `decimalPlaces` | number (int) | no | comma position for `formatAmount` |
| `balance` | number (long, smallest unit) | no | never float-math; see money guard |

### PlayerBalancesResponse
| Field | Type | Nullable |
|---|---|---|
| `player` | string (UUID) | no |
| `balances` | `PlayerBalanceEntry[]` | no (may be empty → empty, intact UI) |

### EconomyEventEntry
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `sequenceNo` | number (long) | no | global order + keyset cursor |
| `currencyCode` | string | no | |
| `eventType` | `EconomyEventType` | no | |
| `amount` | number (long) | no | positive |
| `balanceAfter` | number (long) | no | |
| `transactionId` | string (UUID) | no | |
| `source` | string | no | e.g. `WEBSHOP`, `PLUGIN:pay`, `SYSTEM:initial` |
| `correlationId` | string (UUID) | **yes** | only on transfers |
| `counterpartyUuid` | string (UUID) | **yes** | transfer's other side — render inline, no extra call |
| `timestampEpochMilli` | number (long) | no | Unix millis UTC |
| `playerUuid` | string (UUID) | no | |
| `playerName` | string | **yes** | cached name; may be missing → fallback |

### EconomyHistoryResponse
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `player` | string (UUID) | **yes** | `null` server-wide; set for player history |
| `entries` | `EconomyEventEntry[]` | no | newest-first (`sequenceNo` desc) |
| `nextCursor` | number (long) | **yes** | `null` = last page; else pass as `before` |

### TransactionLegDto
| Field | Type | Nullable |
|---|---|---|
| `playerUuid` | string (UUID) | no |
| `playerName` | string | **yes** |
| `eventType` | `EconomyEventType` | no |
| `balanceAfter` | number (long) | no |

### TransactionDetailResponse
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `transactionId` | string (UUID) | no | |
| `correlationId` | string (UUID) | **yes** | |
| `kind` | `TransactionKind` | no | |
| `currencyCode` | string | no | |
| `displayName` | string | no | |
| `symbol` | string | **yes** | |
| `decimalPlaces` | number (int) | no | |
| `amount` | number (long) | no | |
| `source` | string | no | |
| `metadata` | string (raw JSONB text) | **yes** | parse client-side best-effort |
| `timestampEpochMilli` | number (long) | no | |
| `legs` | `TransactionLegDto[]` | no | **1** (SINGLE) or **2** (TRANSFER); may be 1 for a broken transfer |

### BalanceStreamEvent (SSE frame)
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `playerUuid` | string (UUID) | no | resolve name via cache (no name in frame) |
| `currencyCode` | string | no | |
| `eventType` | `EconomyEventType` | no | |
| `amount` | number (long) | no | |
| `balance` | number (long) | no | balance after event |
| `version` | number (long) | no | = `sequenceNo`; staleness key |
| `transactionId` | string (UUID) | no | |
| `source` | string | no | |
| `correlationId` | string (UUID) | **yes** | |
| `timestampEpochMilli` | number (long) | no | |

## Client-only models (frontend state — not wire types)

### PlayerNameCache
- Shape: `Map<string /*uuid*/, string | null /*name*/>`.
- Seeded from `playerName` in history/detail responses; lazily filled for unknown UUIDs.
- Consumed by SSE rendering (frames carry no name). Fallback: shortened UUID.

### BalanceMap (player tab live state)
- Shape: keyed by `currencyCode` → `{ entry: PlayerBalanceEntry; version: number }`.
- SSE upserts overwrite only when `frame.version > stored.version` (staleness filter per
  `(playerUuid, currencyCode)`).

### PagedList<T> (history / server feed state)
- Fields: `entries: T[]`, `nextCursor: number | null`, `status`, `loadingMore: boolean`,
  `filters: { currency?: string; type?: EconomyEventType; source?: string }`.
- Invariant: `nextCursor` changes **only** via "load more" (`before=nextCursor`); SSE inserts prepend
  and de-dupe by `sequenceNo`/`transactionId` without moving the cursor.

### EconomyViewStatus
- `"loading" | "ready" | "forbidden" | "error"` — mirrors `use-roles` (403 → `forbidden`, a state,
  not an error; unknown txId 404 → dedicated not-found rendering on the detail route).

## Validation & derivation rules (from requirements)
- **Money**: always display via `formatAmount(units, decimalPlaces)`; never float-math (FR-015).
  Guard values ≥ `Number.MAX_SAFE_INTEGER` (see research R6).
- **Direction**: derive sign/label from `eventType`, not from amount (amount is always positive).
- **Transfer counterparty**: from `counterpartyUuid` on the entry — no extra fetch (FR-007).
- **Empty/nullable**: empty `balances`/`entries` → empty intact UI; `symbol=null` → name/code;
  `playerName=null` → cache/shortened-UUID fallback (edge cases).
- **Staleness**: drop SSE frames with `version ≤` last applied per `(playerUuid, currencyCode)`
  (FR-017).
