/**
 * Display labels for the casino kill-switch / maintenance surface.
 *
 * STRICTLY presentation — maps wire enums/values to German strings and badge
 * tones. No state is computed here; enforcement and effective-state resolution
 * live in the backend (the status DTO is already effective).
 */

import type {
  AuditAction,
  AuditTarget,
  GameStatus,
} from "@/lib/api/casino-control-types";
import { gameLabel } from "@/lib/casino/format";

/** Visual tone for a game's effective status (drives the badge + color). */
export type StatusTone = "open" | "closed" | "maintenance";

export function statusTone(status: GameStatus): StatusTone {
  switch (status) {
    case "AVAILABLE":
      return "open";
    case "MAINTENANCE":
      return "maintenance";
    case "DISABLED":
    default:
      return "closed";
  }
}

/** Short German label for a game's effective status. */
export function statusLabel(status: GameStatus): string {
  switch (status) {
    case "AVAILABLE":
      return "Offen";
    case "MAINTENANCE":
      return "Wartung";
    case "DISABLED":
      return "Geschlossen";
    default:
      return status;
  }
}

/** German label for an audit action. */
export function auditActionLabel(action: AuditAction | string): string {
  switch (action) {
    case "TOGGLE_GAME":
      return "Spiel umgeschaltet";
    case "TOGGLE_MAINTENANCE":
      return "Wartung umgeschaltet";
    case "HARD_STOP":
      return "Hard-Stop";
    default:
      return action;
  }
}

/** German label for an audit target (GLOBAL / CRASH / SLOTS). */
export function auditTargetLabel(target: AuditTarget | string): string {
  if (target === "GLOBAL") return "Global (Wartung)";
  return gameLabel(target);
}

/**
 * Human phrasing of the RESULTING flag value. The contract carries only the new
 * value (no previous value), so this describes the outcome, not an old->new pair.
 */
export function auditNewValueLabel(
  action: AuditAction | string,
  newValue: boolean | null,
): string {
  if (action === "HARD_STOP") return "Runde abgebrochen";
  if (newValue === null) return "—";
  if (action === "TOGGLE_MAINTENANCE") {
    return newValue ? "Wartung an (Casino zu)" : "Wartung aus (Casino offen)";
  }
  // TOGGLE_GAME: enabled=true means the game is open.
  return newValue ? "Aktiviert (offen)" : "Deaktiviert (geschlossen)";
}
