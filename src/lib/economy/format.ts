/**
 * Money formatting for the economy surface.
 *
 * Amounts are backend BIGINT in the currency's smallest unit (like cents);
 * `decimalPlaces` says where the comma sits. We NEVER do floating-point math on
 * amounts: the decimal point is placed by string slicing on the integer, and
 * grouping is applied to the integer part (de-DE: "." thousands, "," decimal).
 *
 * Precision guard (FR-015): values within the JS safe-integer range render
 * exactly. Values beyond it cannot be represented exactly as a JS number (the
 * corruption happens in JSON.parse, before we see them), so we render a flagged
 * approximation ("≈ …") rather than silently mis-rounding. See economy plan R6.
 */

/** True when the smallest-unit value is representable exactly as a JS number. */
export function isAmountExact(units: number): boolean {
  return Number.isSafeInteger(units);
}

function groupThousandsDe(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Structured result: the display text plus whether it is exact. */
export function formatAmountParts(
  units: number,
  decimalPlaces: number,
): { text: string; exact: boolean } {
  if (!Number.isFinite(units)) {
    return { text: String(units), exact: false };
  }

  const exact = Number.isSafeInteger(units);
  const negative = units < 0;
  const abs = Math.abs(units);

  // Digit string of the absolute smallest-unit value. For the exact path this is
  // lossless; for the beyond-safe path it is a best-effort integer string that we
  // flag rather than trust.
  const digits = exact ? String(abs) : Math.round(abs).toString();

  let body: string;
  if (decimalPlaces <= 0) {
    body = groupThousandsDe(digits);
  } else {
    const padded = digits.padStart(decimalPlaces + 1, "0");
    const cut = padded.length - decimalPlaces;
    const intPart = groupThousandsDe(padded.slice(0, cut));
    const frac = padded.slice(cut);
    body = `${intPart},${frac}`;
  }

  const signed = negative ? `-${body}` : body;
  return { text: exact ? signed : `≈ ${signed}`, exact };
}

/** Format a smallest-unit amount to a display string at the currency's precision. */
export function formatAmount(units: number, decimalPlaces: number): string {
  return formatAmountParts(units, decimalPlaces).text;
}

/** Prefix a formatted amount with the currency symbol (or code fallback). */
export function formatMoney(
  units: number,
  decimalPlaces: number,
  symbol: string | null,
  currencyCode: string,
): string {
  const amount = formatAmount(units, decimalPlaces);
  const label = symbol ?? currencyCode;
  return `${amount} ${label}`;
}
