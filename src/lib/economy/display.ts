import type {
  BalanceStreamEvent,
  EconomyEventEntry,
  EconomyEventType,
} from "@/lib/api/economy-types";

/** Human-readable German labels for event types (amount is always positive). */
export const EVENT_TYPE_LABELS: Record<EconomyEventType, string> = {
  CREDITED: "Gutschrift",
  DEBITED: "Abbuchung",
  SET: "Gesetzt",
  TRANSFER_OUT: "Überweisung raus",
  TRANSFER_IN: "Überweisung rein",
};

/**
 * Display sign derived from the event TYPE (not the amount, which is always
 * positive). SET is absolute -> no sign.
 */
export function amountSign(type: EconomyEventType): "+" | "-" | "" {
  switch (type) {
    case "CREDITED":
    case "TRANSFER_IN":
      return "+";
    case "DEBITED":
    case "TRANSFER_OUT":
      return "-";
    case "SET":
      return "";
  }
}

const dateFmt = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** Format a Unix-millis timestamp for display (de-DE). */
export function formatTimestamp(epochMilli: number): string {
  return dateFmt.format(new Date(epochMilli));
}

/**
 * Build a history-row entry from a live SSE frame, for optimistic prepend into a
 * feed. A frame lacks some fields (no counterparty, no cached name) — those come
 * in on the next read; `balanceAfter` maps from the frame's post-event balance.
 */
export function streamEventToEntry(
  frame: BalanceStreamEvent,
): EconomyEventEntry {
  return {
    sequenceNo: frame.version,
    currencyCode: frame.currencyCode,
    eventType: frame.eventType,
    amount: frame.amount,
    balanceAfter: frame.balance,
    transactionId: frame.transactionId,
    source: frame.source,
    correlationId: frame.correlationId,
    counterpartyUuid: null,
    timestampEpochMilli: frame.timestampEpochMilli,
    playerUuid: frame.playerUuid,
    playerName: null,
  };
}

/** Best-effort pretty-print of the raw JSONB metadata string; null-safe. */
export function formatMetadata(metadata: string | null): string | null {
  if (!metadata) return null;
  try {
    return JSON.stringify(JSON.parse(metadata), null, 2);
  } catch {
    return metadata; // not valid JSON -> show raw
  }
}
