/**
 * Casino config-editor wire DTOs — derived 1:1 from mc-platform-backend
 * docs/WEB_API.md § "Casino — Config-Editor (Staff, Slice 015)" (+ the config
 * keys in docs/CASINO_API.md § Configuration).
 *
 * Contract conventions (from the docs):
 *  - The config is server-side, versioned, and edited AT RUNTIME (no redeploy).
 *  - Scalars are grouped: crash | slots | guardrail. Each `ScalarView` carries its
 *    OWN `version` (long) for optimistic concurrency — a write echoes the version
 *    it expects; a mismatch is 409 `version_conflict`.
 *  - A scalar value is raw JSON (number | string | boolean here); the backend
 *    validates the concrete type/range and rejects with 400 `invalid_request`.
 *  - The slot math model is published as a whole via a separate endpoint; a publish
 *    creates a NEW immutable model version and flips `casino.slots.model_version`
 *    (OCC via `expectedModelVersionRow`). Manual rollback = PUT scalars/slots with
 *    an older `model_version`.
 *  - RTP save-guardrail (crash `house_edge_bps` + slot-model publish): the backend
 *    computes the RTP and checks it against a band. >= 100% (10000 bps) is a hard
 *    block (never forceable); outside the normal band but < 100% is forceable with
 *    `force=true` + a mandatory `reason` (audited `forced=true`).
 *  - Times are timestamps; money/counters are BIGINT -> number (guard on display).
 *  - Audit paging is `?limit=` only (1..200, default 50); no cursor/keyset.
 */

/** The three scalar groups the editor exposes. */
export type ConfigGroup = "crash" | "slots" | "guardrail";

/** A raw JSON scalar value. The backend is authoritative on the concrete type. */
export type ScalarValue = number | string | boolean;

/** One editable scalar with its optimistic-concurrency version. */
export interface ScalarView {
  key: string;
  value: ScalarValue;
  /** Optimistic-concurrency token (long). Echo it back as `expectedVersion`. */
  version: number;
}

/** The scalar groups block of the snapshot. */
export interface ConfigGroups {
  crash: ScalarView[];
  slots: ScalarView[];
  guardrail: ScalarView[];
}

/**
 * One slot symbol. `tier` is a symbol rank from the `slot_symbol` table; the doc
 * does not pin its JSON type, so it is treated as an opaque integer rank here (the
 * backend is authoritative). Not RTP-relevant (the paytable is keyed by symbolId).
 */
export interface SlotSymbol {
  symbolId: number;
  name: string;
  tier: number;
}

/** One paytable row: matching `matchCount` of `symbolId` pays `multiplierHundredths` (÷100 = ×). */
export interface PaytableEntry {
  symbolId: number;
  matchCount: number;
  multiplierHundredths: number;
}

/**
 * The active slot math model (read side of the snapshot).
 *  - `reelStrips[reelIndex]` is a CSV of symbol ids — the full strip that reel spins.
 *  - `paylines[lineIndex]` is a CSV of length `reels` — the row index (0..rows-1)
 *    the line passes through on each reel.
 */
export interface ActiveModel {
  version: number;
  reels: number;
  rows: number;
  wildSymbolId: number | null;
  rtpTargetBps: number;
  rtpToleranceBps: number;
  symbols: SlotSymbol[];
  reelStrips: string[];
  paylines: string[];
  paytable: PaytableEntry[];
}

/** GET /config — the full snapshot the editor loads. */
export interface ConfigSnapshotResponse {
  groups: ConfigGroups;
  activeSlotModel: ActiveModel;
}

/** One scalar change within a group update (carries its expected version for OCC). */
export interface ScalarChange {
  key: string;
  value: ScalarValue;
  expectedVersion: number;
}

/**
 * PUT /scalars/{group}. Atomic: all changes + audit in one tx. `force` + `reason`
 * are only meaningful when a change moves the RTP out of band (crash house_edge).
 */
export interface ScalarUpdateRequest {
  changes: ScalarChange[];
  force: boolean;
  reason?: string;
}

/** Response of a scalar update. `computedRtpBps` is set when `house_edge` changed. */
export interface ScalarUpdateResponse {
  updated: ScalarView[];
  computedRtpBps: number | null;
}

/**
 * PUT /slots/model. Publishes the whole model. `expectedModelVersionRow` is the
 * OCC token for the model-version pointer. Reel strips / paylines are CSV strings
 * exactly as on `ActiveModel`.
 */
export interface SlotModelPublishRequest {
  reels: number;
  rows: number;
  wildSymbolId?: number | null;
  rtpTargetBps: number;
  rtpToleranceBps: number;
  symbols: SlotSymbol[];
  reelStrips: string[];
  paylines: string[];
  paytable: PaytableEntry[];
  expectedModelVersionRow: number;
  force: boolean;
  reason?: string;
}

/** Verdict of the save-time RTP simulation. */
export type ModelVerdict = "IN_BAND" | "WARN" | "HARD_BLOCK";

/** Response of a successful slot-model publish. */
export interface ModelPublishResponse {
  newModelVersion: number;
  rtpBps: number;
  spins: number;
  verdict: ModelVerdict | string;
}

/** Which config surface an audit row touched. */
export type ConfigChangeGroup = "CRASH" | "SLOTS" | "GUARDRAIL" | "SLOT_MODEL";

/**
 * One config-audit row (newest first). Unlike the kill-switch audit, this carries
 * an old->new pair per changed key, plus the House-Edge non-repudiation fields
 * (`forced`, `computedRtpBps`).
 */
export interface ConfigAuditEntryResponse {
  id: string | number;
  changeGroup: ConfigChangeGroup | string;
  configKey: string;
  oldValue: string | null;
  newValue: string | null;
  actor: string;
  reason: string | null;
  forced: boolean;
  computedRtpBps: number | null;
  /** ISO timestamp string (the doc annotates `timestamp`). */
  at: string;
}
