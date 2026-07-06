/**
 * Relative "last seen" labels for a PAST instant (epoch millis), e.g.
 * "vor 3 Minuten", "gestern". Uses Intl.RelativeTimeFormat with numeric:"auto"
 * for natural German phrasing. Mirrors the coarse-unit approach in expiry.ts.
 */

const relativeFormatter = new Intl.RelativeTimeFormat("de-DE", {
  numeric: "auto",
});

/** Coarse "vor X" label for a past instant; "gerade eben" within the last minute. */
export function formatLastSeen(
  epochMilli: number,
  now: number = Date.now(),
): string {
  const diffMs = epochMilli - now; // negative for the past
  const minutes = Math.round(diffMs / 60_000);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);

  if (days <= -1) return relativeFormatter.format(days, "day");
  if (hours <= -1) return relativeFormatter.format(hours, "hour");
  if (minutes <= -1) return relativeFormatter.format(minutes, "minute");
  return "gerade eben";
}
