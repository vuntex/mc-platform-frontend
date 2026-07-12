/**
 * Pure helpers for the structured slot-model editor.
 *
 * The wire model carries reel strips and paylines as CSV strings; the editor works
 * on parsed integer arrays for a real structured UX (no raw JSON / no raw CSV
 * textareas). These functions convert between the two, run the structural checks
 * the backend also enforces (so the admin gets immediate field-level feedback),
 * and assemble the publish request. The backend remains authoritative — a 400 it
 * returns for anything missed here is still surfaced.
 */

import type {
  ActiveModel,
  PaytableEntry,
  SlotModelPublishRequest,
  SlotSymbol,
} from "@/lib/api/casino-config-types";

/** Editor-side model: reel strips + paylines parsed to integer arrays. */
export interface SlotModelDraft {
  reels: number;
  rows: number;
  wildSymbolId: number | null;
  rtpTargetBps: number;
  rtpToleranceBps: number;
  symbols: SlotSymbol[];
  /** reelStrips[reelIndex] = ordered symbol ids on that reel. */
  reelStrips: number[][];
  /** paylines[lineIndex] = row index (0..rows-1) per reel; length === reels. */
  paylines: number[][];
  paytable: PaytableEntry[];
}

/** Parse a CSV of integers ("12,4,27" -> [12,4,27]); empty/blank -> []. */
export function parseIntCsv(csv: string): number[] {
  const trimmed = csv.trim();
  if (!trimmed) return [];
  return trimmed
    .split(",")
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => !Number.isNaN(n));
}

/** Serialize an integer array back to a CSV ("12,4,27"). */
export function serializeIntCsv(values: number[]): string {
  return values.join(",");
}

/** Build an editable draft from the active model (parses the CSV fields). */
export function draftFromActive(model: ActiveModel): SlotModelDraft {
  return {
    reels: model.reels,
    rows: model.rows,
    wildSymbolId: model.wildSymbolId,
    rtpTargetBps: model.rtpTargetBps,
    rtpToleranceBps: model.rtpToleranceBps,
    symbols: model.symbols.map((s) => ({ ...s })),
    reelStrips: model.reelStrips.map(parseIntCsv),
    paylines: model.paylines.map(parseIntCsv),
    paytable: model.paytable.map((p) => ({ ...p })),
  };
}

/** Look up a symbol by id (null-safe). */
export function symbolById(
  symbols: SlotSymbol[],
  id: number,
): SlotSymbol | undefined {
  return symbols.find((s) => s.symbolId === id);
}

/** Short label for a symbol chip: its name, or "#id" as a fallback. */
export function symbolLabel(symbols: SlotSymbol[], id: number): string {
  const sym = symbolById(symbols, id);
  return sym ? sym.name : `#${id}`;
}

// ---------------------------------------------------------------------------
// Validation — mirrors the backend's structural rules for immediate feedback
// ---------------------------------------------------------------------------

export type SlotIssueScope =
  | "model"
  | "symbol"
  | "reel"
  | "payline"
  | "paytable"
  | "wild";

export interface SlotModelIssue {
  scope: SlotIssueScope;
  /** Index of the entity within its scope (symbol/reel/payline/paytable row). */
  index?: number;
  message: string;
}

export interface SlotModelValidation {
  ok: boolean;
  issues: SlotModelIssue[];
}

/** All issues for a given scope (+ optional index) — for field-level rendering. */
export function issuesFor(
  validation: SlotModelValidation,
  scope: SlotIssueScope,
  index?: number,
): SlotModelIssue[] {
  return validation.issues.filter(
    (i) => i.scope === scope && (index === undefined || i.index === index),
  );
}

/**
 * Validate a draft. Returns field-scoped issues so the editor can show them next
 * to the offending element rather than as one global error.
 */
export function validateDraft(draft: SlotModelDraft): SlotModelValidation {
  const issues: SlotModelIssue[] = [];

  if (draft.reels < 1) {
    issues.push({ scope: "model", message: "Es muss mindestens eine Walze geben." });
  }
  if (draft.rows < 1) {
    issues.push({ scope: "model", message: "Es muss mindestens eine Reihe geben." });
  }

  // Symbols: unique ids, non-empty names.
  const seenIds = new Set<number>();
  draft.symbols.forEach((sym, i) => {
    if (!sym.name.trim()) {
      issues.push({ scope: "symbol", index: i, message: "Name darf nicht leer sein." });
    }
    if (!Number.isInteger(sym.symbolId)) {
      issues.push({ scope: "symbol", index: i, message: "Symbol-ID muss eine ganze Zahl sein." });
    } else if (seenIds.has(sym.symbolId)) {
      issues.push({ scope: "symbol", index: i, message: `Symbol-ID ${sym.symbolId} ist doppelt.` });
    } else {
      seenIds.add(sym.symbolId);
    }
  });
  if (draft.symbols.length === 0) {
    issues.push({ scope: "symbol", message: "Es muss mindestens ein Symbol geben." });
  }

  const symbolExists = (id: number) => seenIds.has(id);

  // Wild: null or an existing symbol.
  if (draft.wildSymbolId !== null && !symbolExists(draft.wildSymbolId)) {
    issues.push({ scope: "wild", message: `Wild-Symbol ${draft.wildSymbolId} ist kein definiertes Symbol.` });
  }

  // Reel strips: one per reel, non-empty, only known symbols.
  if (draft.reelStrips.length !== draft.reels) {
    issues.push({
      scope: "model",
      message: `Es müssen genau ${draft.reels} Walzen-Streifen vorhanden sein (aktuell ${draft.reelStrips.length}).`,
    });
  }
  draft.reelStrips.forEach((strip, r) => {
    if (strip.length === 0) {
      issues.push({ scope: "reel", index: r, message: "Der Walzen-Streifen darf nicht leer sein." });
    }
    const unknown = strip.filter((id) => !symbolExists(id));
    if (unknown.length > 0) {
      issues.push({
        scope: "reel",
        index: r,
        message: `Unbekannte Symbol-ID(s): ${Array.from(new Set(unknown)).join(", ")}.`,
      });
    }
  });

  // Paylines: length === reels, each row index in 0..rows-1.
  draft.paylines.forEach((line, l) => {
    if (line.length !== draft.reels) {
      issues.push({
        scope: "payline",
        index: l,
        message: `Eine Linie muss ${draft.reels} Positionen haben (eine je Walze), hat aber ${line.length}.`,
      });
    }
    const bad = line.filter((row) => row < 0 || row >= draft.rows);
    if (bad.length > 0) {
      issues.push({
        scope: "payline",
        index: l,
        message: `Reihen-Index außerhalb 0..${draft.rows - 1}.`,
      });
    }
  });
  if (draft.paylines.length === 0) {
    issues.push({ scope: "payline", message: "Es muss mindestens eine Gewinnlinie geben." });
  }

  // Paytable: known symbol, sane match count, non-negative multiplier, no dupes.
  const seenPaytableKeys = new Set<string>();
  draft.paytable.forEach((row, i) => {
    if (!symbolExists(row.symbolId)) {
      issues.push({ scope: "paytable", index: i, message: `Symbol ${row.symbolId} ist nicht definiert.` });
    }
    if (row.matchCount < 2 || row.matchCount > draft.reels) {
      issues.push({
        scope: "paytable",
        index: i,
        message: `Trefferzahl muss zwischen 2 und ${draft.reels} liegen.`,
      });
    }
    if (row.multiplierHundredths < 0) {
      issues.push({ scope: "paytable", index: i, message: "Multiplikator darf nicht negativ sein." });
    }
    const key = `${row.symbolId}:${row.matchCount}`;
    if (seenPaytableKeys.has(key)) {
      issues.push({
        scope: "paytable",
        index: i,
        message: "Doppelter Eintrag für dieses Symbol und diese Trefferzahl.",
      });
    } else {
      seenPaytableKeys.add(key);
    }
  });

  return { ok: issues.length === 0, issues };
}

/** Assemble the publish request from a draft (serializes the CSV fields). */
export function buildPublishRequest(
  draft: SlotModelDraft,
  expectedModelVersionRow: number,
  force: boolean,
  reason?: string,
): SlotModelPublishRequest {
  return {
    reels: draft.reels,
    rows: draft.rows,
    wildSymbolId: draft.wildSymbolId,
    rtpTargetBps: draft.rtpTargetBps,
    rtpToleranceBps: draft.rtpToleranceBps,
    symbols: draft.symbols.map((s) => ({ ...s })),
    reelStrips: draft.reelStrips.map(serializeIntCsv),
    paylines: draft.paylines.map(serializeIntCsv),
    paytable: draft.paytable.map((p) => ({ ...p })),
    expectedModelVersionRow,
    force,
    ...(reason && reason.trim() ? { reason: reason.trim() } : {}),
  };
}

/** True when the draft differs from the active model (drives the Publish button). */
export function isModelDirty(draft: SlotModelDraft, active: ActiveModel): boolean {
  const built = buildPublishRequest(draft, active.version, false);
  if (
    built.reels !== active.reels ||
    built.rows !== active.rows ||
    (built.wildSymbolId ?? null) !== active.wildSymbolId ||
    built.rtpTargetBps !== active.rtpTargetBps ||
    built.rtpToleranceBps !== active.rtpToleranceBps
  ) {
    return true;
  }
  if (JSON.stringify(built.reelStrips) !== JSON.stringify(active.reelStrips)) return true;
  if (JSON.stringify(built.paylines) !== JSON.stringify(active.paylines)) return true;
  if (JSON.stringify(built.symbols) !== JSON.stringify(active.symbols)) return true;
  if (JSON.stringify(built.paytable) !== JSON.stringify(active.paytable)) return true;
  return false;
}
