/**
 * Casino kill-switch / maintenance wire DTOs — derived 1:1 from
 * mc-platform-backend docs/WEB_API.md § "Casino Kill-Switch/Wartungsmodus
 * (Admin, Slice 013)" and docs/CASINO_API.md § "Kill-switch status".
 *
 * Contract conventions (from the docs):
 *  - The status DTO is EFFECTIVE: global maintenance already overrides per-game,
 *    so a game reads `MAINTENANCE` whenever maintenance is on, regardless of its
 *    own enabled flag ("global überschreibt pro Spiel").
 *  - Toggle requests carry an OPTIONAL reason; the hard-stop reason is MANDATORY.
 *  - The hard-stop refund amount is BIGINT chips (`long`) -> `number` (guard on
 *    display like the economy/stats slices).
 *  - Times are epoch-millis.
 *  - There is NO cursor/keyset audit pagination — only `?limit=` (1..200, default 50).
 */

/** Effective availability of a single game. */
export type GameStatus = "AVAILABLE" | "DISABLED" | "MAINTENANCE";

/** Games the toggle endpoint accepts as the `{game}` path segment. */
export type ControlGame = "CRASH" | "SLOTS";

/** One game's effective status (render any `game` value defensively). */
export interface GameStatusView {
  game: string;
  status: GameStatus;
}

/**
 * Current flag state. Response of the toggle PUTs AND of the public status GET —
 * so a toggle's response IS the fresh state (no separate re-read needed).
 */
export interface CasinoStatusResponse {
  /** The raw global maintenance flag (this one is NOT masked). */
  maintenance: boolean;
  games: GameStatusView[];
}

/** PUT /games/{game}: enable/disable one game. Reason optional. */
export interface ToggleGameRequest {
  enabled: boolean;
  reason?: string;
}

/** PUT /maintenance: maintenance=true closes the whole casino. Reason optional. */
export interface MaintenanceRequest {
  maintenance: boolean;
  reason?: string;
}

/** POST /crash/hard-stop: reason is MANDATORY (empty -> 400 reason_required). */
export interface HardStopRequest {
  reason: string;
}

/** Result of a hard-stop: what was aborted and refunded. */
export interface HardStopResponse {
  /** The aborted round, or null if none was running. */
  roundId: string | null;
  /** Count of active bets refunded. */
  refundedBets: number;
  /** Total chips refunded (BIGINT). */
  refundedAmount: number;
}

export type AuditAction = "TOGGLE_GAME" | "TOGGLE_MAINTENANCE" | "HARD_STOP";
export type AuditTarget = "GLOBAL" | "CRASH" | "SLOTS";

/**
 * One audit row (newest first). Note the contract carries only the RESULTING
 * value (`newValue`), not a previous value — there is no old->new pair to show.
 */
export interface AuditEntryResponse {
  /** Opaque id; used only as a table key. */
  id: string | number;
  action: AuditAction | string;
  target: AuditTarget | string;
  /** The resulting flag value for a toggle; null for HARD_STOP. */
  newValue: boolean | null;
  /** Acting staff UUID. */
  actor: string;
  reason: string | null;
  /** Present for HARD_STOP rows. */
  refundedBets: number | null;
  roundId: string | null;
  atEpochMs: number;
}
