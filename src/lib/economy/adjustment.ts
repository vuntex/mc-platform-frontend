/**
 * Pure logic for the manual chip-adjustment surface (WEB_API.md §8). No React,
 * no I/O — just parsing, validation, and the effect projection the confirm step
 * shows. The backend is authoritative on every rule here; these checks only
 * spare the operator a pointless failing round-trip and drive disabled states.
 */

import { MAX_CHIP_ADJUSTMENT_UNITS } from "@/lib/config";
import type { AdjustDirection } from "@/lib/api/economy-types";

/** The currency this surface operates on (the endpoint is CHIPS-only). */
export const CHIPS_CURRENCY_CODE = "CHIPS";

/** Backend reason bounds (trimmed 1–512 chars; empty/too long -> 400). */
export const REASON_MAX_LENGTH = 512;

/** German label for a direction, in the operator's terms. */
export function directionLabel(direction: AdjustDirection): string {
  return direction === "CREDIT" ? "Gutschrift" : "Abzug";
}

/**
 * Parse the amount input into a positive whole-unit integer, or null when it is
 * not a usable number. Chips carry no decimals, so the smallest unit IS a whole
 * chip — no float conversion. Rejects non-integers, ≤ 0, and non-finite input.
 */
export function parseAmountInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  // Only plain digits — reject signs, decimals, exponents, whitespace-in-middle.
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value <= 0) return null;
  return value;
}

export interface AdjustmentDraft {
  direction: AdjustDirection;
  /** Raw amount input string (as typed). */
  amount: string;
  /** Raw reason input string (as typed). */
  reason: string;
}

export interface AdjustmentValidation {
  amount: number | null;
  reason: string;
  amountError: string | null;
  reasonError: string | null;
  /** True only when both fields are valid and ready to confirm. */
  valid: boolean;
}

/**
 * Validate a draft against the backend's field rules. Returns the parsed amount,
 * the trimmed reason, and a per-field German error (or null). `valid` gates the
 * "next" / confirm action — an empty reason can never be submitted (FR: empty
 * reason -> submit locked; the backend rejects it anyway).
 */
export function validateAdjustment(draft: AdjustmentDraft): AdjustmentValidation {
  const amount = parseAmountInput(draft.amount);
  const reason = draft.reason.trim();

  let amountError: string | null = null;
  if (draft.amount.trim() === "") {
    amountError = null; // pristine empty field: no error yet, just not valid
  } else if (amount === null) {
    amountError = "Bitte eine ganze Zahl größer als 0 eingeben.";
  } else if (amount > MAX_CHIP_ADJUSTMENT_UNITS) {
    amountError = `Der Höchstbetrag pro Anpassung ist ${MAX_CHIP_ADJUSTMENT_UNITS.toLocaleString(
      "de-DE",
    )} Chips.`;
  }

  let reasonError: string | null = null;
  if (reason.length > REASON_MAX_LENGTH) {
    reasonError = `Der Grund darf höchstens ${REASON_MAX_LENGTH} Zeichen lang sein.`;
  }

  const valid =
    amount !== null &&
    amountError === null &&
    reason.length > 0 &&
    reasonError === null;

  return { amount, reason, amountError, reasonError, valid };
}

/**
 * The balance after applying `amount` in `direction` to `current`, or null when
 * it cannot be represented exactly (either operand beyond 2^53, so the confirm
 * step should not assert a precise figure). A DEBIT is allowed to compute a
 * negative here — the caller flags that as "would overdraw"; the backend refuses
 * it (422 insufficient_funds, balance never goes negative).
 */
export function projectedBalance(
  current: number,
  direction: AdjustDirection,
  amount: number,
): number | null {
  if (!Number.isSafeInteger(current) || !Number.isSafeInteger(amount)) {
    return null;
  }
  const next = direction === "CREDIT" ? current + amount : current - amount;
  return Number.isSafeInteger(next) ? next : null;
}

/**
 * True when a DEBIT would take a known balance below zero. Used only for a soft
 * inline warning — the balance may be stale, so it never hard-blocks; the
 * backend is the authority (insufficient_funds).
 */
export function wouldOverdraw(
  current: number,
  direction: AdjustDirection,
  amount: number,
): boolean {
  return direction === "DEBIT" && amount > current;
}
