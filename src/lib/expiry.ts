/**
 * Expiry handling — keep the two directions apart:
 *   - INPUT is a duration  -> expiresInSeconds (null = permanent)
 *   - DISPLAY is an instant -> expiresAtEpochMilli (null = permanent)
 */

export interface DurationPreset {
  label: string;
  seconds: number;
}

/** Presets offered when granting (1d / 7d / 30d), plus "permanent" and custom. */
export const DURATION_PRESETS: DurationPreset[] = [
  { label: "1 Tag", seconds: 86_400 },
  { label: "7 Tage", seconds: 604_800 },
  { label: "30 Tage", seconds: 2_592_000 },
];

export type DurationUnit = "minutes" | "hours" | "days";

export const DURATION_UNIT_SECONDS: Record<DurationUnit, number> = {
  minutes: 60,
  hours: 3_600,
  days: 86_400,
};

/** Convert a custom (value, unit) into seconds, or null if not a positive number. */
export function customDurationToSeconds(
  value: number,
  unit: DurationUnit,
): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * DURATION_UNIT_SECONDS[unit]);
}

export interface ExpiryDisplay {
  /** Human label, e.g. "Permanent", "25.06.2026, 14:30 (in 5 Tagen)", "abgelaufen". */
  text: string;
  permanent: boolean;
  expired: boolean;
}

const dateFormatter = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
});

const relativeFormatter = new Intl.RelativeTimeFormat("de-DE", {
  numeric: "auto",
});

/** Format an expiry instant for display, including a relative "Restzeit". */
export function formatExpiry(
  expiresAtEpochMilli: number | null,
  now: number = Date.now(),
): ExpiryDisplay {
  if (expiresAtEpochMilli == null) {
    return { text: "Permanent", permanent: true, expired: false };
  }

  const absolute = dateFormatter.format(new Date(expiresAtEpochMilli));
  const diffMs = expiresAtEpochMilli - now;

  if (diffMs <= 0) {
    return { text: `${absolute} (abgelaufen)`, permanent: false, expired: true };
  }

  return {
    text: `${absolute} (${formatRelative(diffMs)})`,
    permanent: false,
    expired: false,
  };
}

/** Coarse relative formatting: picks the largest sensible unit. */
function formatRelative(diffMs: number): string {
  const seconds = Math.round(diffMs / 1000);
  const minutes = Math.round(seconds / 60);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);

  if (days >= 1) return relativeFormatter.format(days, "day");
  if (hours >= 1) return relativeFormatter.format(hours, "hour");
  if (minutes >= 1) return relativeFormatter.format(minutes, "minute");
  return relativeFormatter.format(seconds, "second");
}
