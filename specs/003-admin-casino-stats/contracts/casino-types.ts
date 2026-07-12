/**
 * Casino admin-stats wire DTOs — derived 1:1 from mc-platform-backend
 * docs/WEB_API.md § "Casino-Stats (Admin, Slice 012)" (/api/web/casino/stats/**).
 *
 * Contract conventions (from the doc):
 *  - Money & counters are BIGINT -> `number` here (guard values > 2^53 on display,
 *    same policy as the economy slice).
 *  - RTP and hit rate are in BASIS POINTS (bps): 9750 = 97.50%.
 *  - Multipliers are in HUNDREDTHS: 100 = 1.00x, 250 = 2.50x.
 *  - Times are epoch-millis.
 *  - `null` means "not computable" (e.g. RTP with handle = 0, avg cashout with no
 *    cashed-out play, activity times with no activity). NEVER render null as 0.
 *
 * This file is the source of truth for src/lib/api/casino-types.ts.
 */

/** Casino games STATS-1 reports on. Treat defensively: render any value; only
 * CRASH/SLOTS have game-specific extras. */
export type CasinoGame = "CRASH" | "SLOTS" | "OTHER";

/** Server-wide aggregate for the whole server or one game (no per-player fields). */
export interface ServerStatsBlock {
  /** Total stake volume (handle), BIGINT. */
  handle: number;
  /** Total amount paid out, BIGINT. */
  totalPayout: number;
  /** handle - payout, BIGINT. Positive = chips removed (sink), negative = added (source). */
  houseProfit: number;
  /** Number of plays. */
  plays: number;
  /** Plays counted as a win (incl. partial wins below stake). */
  winningPlays: number;
  /** winningPlays / plays in bps; null when plays = 0. */
  hitRateBps: number | null;
  /** Distinct players with activity. */
  uniquePlayers: number;
  /** payout*10000/handle in bps; null when handle = 0. */
  realRtpBps: number | null;
}

/** Server-wide per-game block: a ServerStatsBlock plus RTP band + game-specific aggregates. */
export interface ServerGameStatsBlock {
  game: CasinoGame;
  stats: ServerStatsBlock;
  /** Configured target RTP in bps; null when not applicable to the game. */
  targetRtpBps: number | null;
  /** Allowed deviation band in bps; null when not applicable. */
  toleranceBps: number | null;
  /** |realRtp - targetRtp| > tolerance. */
  rtpDeviationFlagged: boolean;
  /** CRASH only (hundredths); null otherwise. */
  highestCashoutMult: number | null;
  /** CRASH only (hundredths); null otherwise / when no cashed-out play. */
  avgCashoutMult: number | null;
  /** CRASH only; null otherwise. */
  bustCount: number | null;
  /** SLOTS only (BIGINT); null otherwise. */
  bestSpinWin: number | null;
}

export interface ServerCasinoStatsResponse {
  global: ServerStatsBlock;
  perGame: ServerGameStatsBlock[];
}

/** Per-player, net-first aggregate (admin view). */
export interface AdminStatsBlock {
  /** totalPayout - handle, BIGINT (negative = net loss). */
  net: number;
  handle: number;
  totalPayout: number;
  plays: number;
  winningPlays: number;
  /** winningPlays / plays in bps; null when plays = 0. */
  hitRateBps: number | null;
  /** Biggest single win, BIGINT; null when no activity. */
  biggestWin: number | null;
  /** = chip sink/source = handle - payout, BIGINT. */
  houseProfit: number;
  /** epoch-millis; null when no activity. */
  firstActivityEpochMs: number | null;
  /** epoch-millis; null when no activity. */
  lastActivityEpochMs: number | null;
}

/** Per-player per-game block: AdminStatsBlock + RTP band + game-specific aggregates. */
export interface AdminGameStatsBlock {
  game: CasinoGame;
  stats: AdminStatsBlock;
  realRtpBps: number | null;
  targetRtpBps: number | null;
  toleranceBps: number | null;
  rtpDeviationFlagged: boolean;
  highestCashoutMult: number | null; // CRASH
  avgCashoutMult: number | null; // CRASH
  bustCount: number | null; // CRASH
  bestSpinWin: number | null; // SLOTS
}

export interface AdminPlayerCasinoStatsResponse {
  /** Player UUID the stats belong to. */
  player: string;
  total: AdminStatsBlock;
  perGame: AdminGameStatsBlock[];
  /** Player-level anomaly flag (|net| > configured threshold). Admin-only. */
  anomalyFlag: boolean;
  /**
   * Admin-only analysis/nudge metrics (e.g. streaks) MAY appear here IF the
   * STATS-1 admin contract returns them. Only `anomalyFlag` is defined today;
   * render any additional admin-only fields defensively when present, and never
   * surface them on the player-facing casino UI. Extend this interface 1:1 with
   * the contract if/when such fields are documented.
   */
}

/** POST /rebuild response — OUT OF SCOPE for this feature (not surfaced). Kept for completeness. */
export interface RebuildResultResponse {
  lastSequenceNo: number;
  rowsRebuilt: number;
}
