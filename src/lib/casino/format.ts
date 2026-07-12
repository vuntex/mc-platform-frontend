/**
 * Display formatting for the admin casino-stats surface.
 *
 * STRICTLY presentation: the frontend computes NO statistics. The only derived
 * value here is the RTP deviation indicator, which is a pure comparison of the
 * backend-supplied real/target RTP against the backend-supplied tolerance band
 * (WEB_API.md § Casino-Stats). Everything else maps a wire field to a string.
 *
 * Units (from the contract): money/counters BIGINT; RTP & hit rate in bps;
 * multipliers in hundredths; times epoch-millis; `null` = not computable.
 * Chips carry no currency metadata, so amounts are whole-unit integers — we reuse
 * the economy grouping + >2^53 guard at decimalPlaces = 0.
 */

import { formatAmountParts } from "@/lib/economy/format";
import type { CasinoGame } from "@/lib/api/casino-types";

/** Readable label for a casino game (unknown values fall through as-is). */
export function gameLabel(game: CasinoGame | string): string {
  switch (game) {
    case "CRASH":
      return "Crash";
    case "SLOTS":
      return "Slots";
    case "OTHER":
      return "Sonstige";
    default:
      return game;
  }
}

/** Shown for a metric the backend reports as not computable (`null`). */
export const NOT_COMPUTABLE = "nicht berechenbar";
/** Shown for a game-specific field that does not apply to this game. */
export const NOT_APPLICABLE = "—";

/** Format a whole-unit chip amount (de-DE grouping; flags values beyond 2^53). */
export function formatChips(units: number | null): string {
  if (units === null) return NOT_APPLICABLE;
  return formatAmountParts(units, 0).text;
}

/** True when a chip amount is representable exactly (mirrors economy isAmountExact). */
export function isChipsExact(units: number | null): boolean {
  return units === null ? true : Number.isSafeInteger(units);
}

/** bps -> percent string. 9750 -> "97,50 %". null -> "nicht berechenbar". */
export function formatBpsPercent(bps: number | null): string {
  if (bps === null || !Number.isFinite(bps)) return NOT_COMPUTABLE;
  return `${formatAmountParts(bps, 2).text} %`;
}

/** hundredths -> multiplier string. 250 -> "2,50×". null -> "—". */
export function formatMultiplier(hundredths: number | null): string {
  if (hundredths === null || !Number.isFinite(hundredths)) return NOT_APPLICABLE;
  return `${formatAmountParts(hundredths, 2).text}×`;
}

/** epoch-millis -> readable de-DE date/time. null -> "—". */
export function formatEpochMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return NOT_APPLICABLE;
  return new Date(ms).toLocaleString("de-DE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export type RtpBand = "in-tolerance" | "out-of-band" | "not-computable";

/**
 * Classify the RTP deviation indicator against the delivered tolerance band.
 * Not a statistic recomputation: `real`, `target` and `tolerance` are all
 * backend-supplied; this only compares them. When the band is present we compute
 * `|real - target| > tolerance`; otherwise we defer to the backend's own
 * `rtpDeviationFlagged`. `null` real/target -> not computable.
 */
export function classifyRtpBand(
  realRtpBps: number | null,
  targetRtpBps: number | null,
  toleranceBps: number | null,
  rtpDeviationFlagged: boolean,
): RtpBand {
  if (realRtpBps === null || targetRtpBps === null) return "not-computable";
  if (toleranceBps !== null && Number.isFinite(toleranceBps)) {
    return Math.abs(realRtpBps - targetRtpBps) > toleranceBps
      ? "out-of-band"
      : "in-tolerance";
  }
  return rtpDeviationFlagged ? "out-of-band" : "in-tolerance";
}

/** German label for an RTP band (for the indicator badge). */
export function rtpBandLabel(band: RtpBand): string {
  switch (band) {
    case "in-tolerance":
      return "in Toleranz";
    case "out-of-band":
      return "außerhalb Band";
    case "not-computable":
      return NOT_COMPUTABLE;
  }
}

/** Short explanation of an RTP band state (for tooltips). */
export function rtpBandHelp(band: RtpBand): string {
  switch (band) {
    case "in-tolerance":
      return "Der reale RTP liegt innerhalb des Toleranzbands um den Ziel-RTP – im erwarteten Rahmen.";
    case "out-of-band":
      return "Der reale RTP weicht stärker als das erlaubte Toleranzband vom Ziel-RTP ab. Mögliche Ursachen: zu wenige Runden (statistisches Rauschen), eine falsch konfigurierte Auszahlungsquote oder auffälliges Spielverhalten.";
    case "not-computable":
      return "Noch nicht berechenbar – z. B. weil noch kein Einsatzvolumen vorliegt.";
  }
}

export type SinkSourceDirection = "sink" | "source" | "neutral";

/**
 * Frame house profit as its effect on the chip economy. Positive = net chips
 * removed from circulation (sink); negative = net chips added (source). Same
 * underlying `houseProfit` value, shown by direction.
 */
export function sinkSource(houseProfit: number): {
  direction: SinkSourceDirection;
  label: string;
} {
  if (houseProfit > 0) return { direction: "sink", label: "Sink · dem Kreislauf entzogen" };
  if (houseProfit < 0) return { direction: "source", label: "Source · dem Kreislauf zugeführt" };
  return { direction: "neutral", label: "neutral" };
}
