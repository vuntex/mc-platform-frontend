/**
 * Economy wire DTOs — aligned 1:1 to the backend (ECO_API.md §4). Field names
 * and nullability match exactly what the Spring service emits; do not rename or
 * loosen without a backend change.
 *
 * Money note: amounts are backend `long` in the currency's smallest unit,
 * modelled as `number` per the authoritative types. Never do float-math on them;
 * format via `formatAmount` (see @/lib/economy/format). See economy plan R6 for
 * the >2^53 handling decision.
 */

export type EconomyEventType =
  | "CREDITED"
  | "DEBITED"
  | "SET"
  | "TRANSFER_OUT"
  | "TRANSFER_IN";

export type TransactionKind = "SINGLE" | "TRANSFER";

/** All event types, in enum order — for filter controls and validation. */
export const ECONOMY_EVENT_TYPES: readonly EconomyEventType[] = [
  "CREDITED",
  "DEBITED",
  "SET",
  "TRANSFER_OUT",
  "TRANSFER_IN",
];

export interface PlayerBalanceEntry {
  currencyCode: string;
  displayName: string;
  symbol: string | null;
  decimalPlaces: number;
  balance: number; // BIGINT, smallest unit
}

export interface PlayerBalancesResponse {
  player: string; // UUID
  balances: PlayerBalanceEntry[];
}

export interface EconomyEventEntry {
  sequenceNo: number;
  currencyCode: string;
  eventType: EconomyEventType;
  amount: number;
  balanceAfter: number;
  transactionId: string; // UUID
  source: string;
  correlationId: string | null;
  counterpartyUuid: string | null;
  timestampEpochMilli: number;
  playerUuid: string; // UUID
  playerName: string | null;
}

export interface EconomyHistoryResponse {
  player: string | null; // null server-wide; set for player history
  entries: EconomyEventEntry[];
  nextCursor: number | null; // null = last page
}

export interface TransactionLegDto {
  playerUuid: string;
  playerName: string | null;
  eventType: EconomyEventType;
  balanceAfter: number;
}

export interface TransactionDetailResponse {
  transactionId: string;
  correlationId: string | null;
  kind: TransactionKind;
  currencyCode: string;
  displayName: string;
  symbol: string | null;
  decimalPlaces: number;
  amount: number;
  source: string;
  metadata: string | null; // raw JSONB text
  timestampEpochMilli: number;
  legs: TransactionLegDto[]; // 1 (SINGLE) or 2 (TRANSFER); may be 1 for a broken transfer
}

/** SSE frame (ECO_API.md §SSE). No playerName — resolve via the name cache. */
export interface BalanceStreamEvent {
  playerUuid: string;
  currencyCode: string;
  eventType: EconomyEventType;
  amount: number;
  balance: number;
  version: number; // = sequenceNo (ordering / staleness)
  transactionId: string;
  source: string;
  correlationId: string | null;
  timestampEpochMilli: number;
}
