// Economy wire types — copied 1:1 from ECO_API.md §4 (authoritative backend reference).
// DO NOT invent or diverge. When these land in the app they belong in src/lib/api/types.ts
// (or a src/lib/api/economy-types.ts) alongside the existing DTOs.
//
// Money note: `number` matches the authoritative types. Amounts are backend `long` in the
// currency's smallest unit. See research.md R6 for the >2^53 guard decision.

export type EconomyEventType =
  | "CREDITED" | "DEBITED" | "SET" | "TRANSFER_OUT" | "TRANSFER_IN";
export type TransactionKind = "SINGLE" | "TRANSFER";

export interface PlayerBalanceEntry {
  currencyCode: string;
  displayName: string;
  symbol: string | null;
  decimalPlaces: number;
  balance: number;          // BIGINT, smallest unit
}
export interface PlayerBalancesResponse {
  player: string;           // UUID
  balances: PlayerBalanceEntry[];
}

export interface EconomyEventEntry {
  sequenceNo: number;
  currencyCode: string;
  eventType: EconomyEventType;
  amount: number;
  balanceAfter: number;
  transactionId: string;    // UUID
  source: string;
  correlationId: string | null;
  counterpartyUuid: string | null;
  timestampEpochMilli: number;
  playerUuid: string;       // UUID
  playerName: string | null;
}
export interface EconomyHistoryResponse {
  player: string | null;    // null for server-wide history; set for player history
  entries: EconomyEventEntry[];
  nextCursor: number | null;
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
  metadata: string | null;  // raw JSONB text
  timestampEpochMilli: number;
  legs: TransactionLegDto[];
}

// SSE frame
export interface BalanceStreamEvent {
  playerUuid: string;
  currencyCode: string;
  eventType: EconomyEventType;
  amount: number;
  balance: number;
  version: number;          // = sequenceNo (ordering / staleness)
  transactionId: string;
  source: string;
  correlationId: string | null;
  timestampEpochMilli: number;
}

// Format amounts (from ECO_API.md §4). Keep smallest-unit ints internally; format only for display.
export function formatAmount(units: number, decimalPlaces: number): string {
  if (decimalPlaces === 0) return String(units);
  const f = Math.pow(10, decimalPlaces);
  return (units / f).toFixed(decimalPlaces);
}
