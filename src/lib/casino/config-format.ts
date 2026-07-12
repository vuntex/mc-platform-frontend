/**
 * Display formatting + presentation metadata for the casino config editor.
 *
 * STRICTLY presentation. The frontend computes NO house edge / RTP: the target
 * RTP is a trivial derivation of the backend-supplied `house_edge_bps`
 * (target = 10000 − houseEdge, per CASINO_API.md), and the guardrail band
 * classification is a pure comparison of backend-supplied values. Everything else
 * maps a wire value/enum to a German string. The backend is authoritative for
 * validation, the RTP simulation, and the guardrail decision.
 */

import { formatBpsPercent } from "@/lib/casino/format";
import type {
  ConfigChangeGroup,
  ModelVerdict,
  ScalarValue,
} from "@/lib/api/casino-config-types";

export { formatBpsPercent };

/** Crash target RTP (bps) = 10000 − house edge (bps). null-safe. */
export function crashTargetRtpBps(houseEdgeBps: number | null): number | null {
  if (houseEdgeBps === null || !Number.isFinite(houseEdgeBps)) return null;
  return 10000 - houseEdgeBps;
}

/** ms -> a compact "1,50 s" / "50 ms" label for timing scalars. */
export function formatMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "—";
  if (ms >= 1000) {
    const s = ms / 1000;
    return `${s.toLocaleString("de-DE", { maximumFractionDigits: 2 })} s`;
  }
  return `${ms.toLocaleString("de-DE")} ms`;
}

/** Guardrail band verdict, mirrored client-side for display context only. */
export type GuardrailBand = "in-band" | "out-of-band" | "hard-block";

/**
 * Classify a computed RTP against the guardrail band (all bps, all backend
 * values). >= hard ceiling is a hard block; below min or above max (but under the
 * ceiling) is out-of-band; otherwise in band. Used to explain the band in the UI;
 * the backend's own verdict/422 is authoritative for whether a save is allowed.
 */
export function classifyGuardrail(
  computedBps: number,
  bandMinBps: number | null,
  bandMaxBps: number | null,
  hardCeilingBps: number | null,
): GuardrailBand {
  if (hardCeilingBps !== null && computedBps >= hardCeilingBps) {
    return "hard-block";
  }
  if (
    (bandMinBps !== null && computedBps < bandMinBps) ||
    (bandMaxBps !== null && computedBps > bandMaxBps)
  ) {
    return "out-of-band";
  }
  return "in-band";
}

/** German label + tone for a slot-model publish verdict. */
export function verdictInfo(verdict: ModelVerdict | string): {
  label: string;
  tone: "ok" | "warn" | "block";
} {
  switch (verdict) {
    case "IN_BAND":
      return { label: "Im Band", tone: "ok" };
    case "WARN":
      return { label: "Erzwungen (außerhalb Band)", tone: "warn" };
    case "HARD_BLOCK":
      return { label: "Hart blockiert", tone: "block" };
    default:
      return { label: verdict, tone: "warn" };
  }
}

/** German label for a config-audit change group. */
export function changeGroupLabel(group: ConfigChangeGroup | string): string {
  switch (group) {
    case "CRASH":
      return "Crash";
    case "SLOTS":
      return "Slots";
    case "GUARDRAIL":
      return "Guardrail";
    case "SLOT_MODEL":
      return "Slot-Modell";
    default:
      return group;
  }
}

/** German label for the crash growth-curve family (open enum; unknown passes through). */
export function growthLabel(value: string): string {
  switch (value) {
    case "exponential":
      return "Exponentiell";
    case "linear":
      return "Linear";
    default:
      return value;
  }
}

// ---------------------------------------------------------------------------
// Scalar field presentation metadata
// ---------------------------------------------------------------------------

/** How a scalar is edited. */
export type ScalarInputKind = "integer" | "decimal" | "enum" | "text" | "boolean";

export interface ScalarOption {
  value: string;
  label: string;
}

export interface ScalarFieldMeta {
  label: string;
  /** Short unit suffix shown next to the input (e.g. "bps", "ms", "Chips"). */
  unit?: string;
  help?: string;
  kind: ScalarInputKind;
  /** For `enum` kind. */
  options?: ScalarOption[];
  /** Soft bounds for client-side hinting only — the backend is authoritative. */
  min?: number;
  max?: number;
  /** True for house-edge-relevant scalars that need the extra RTP-confirm step. */
  rtpRelevant?: boolean;
}

const GROWTH_OPTIONS: ScalarOption[] = [
  { value: "exponential", label: "Exponentiell" },
  { value: "linear", label: "Linear" },
];

/**
 * Presentation metadata for the known config keys (CASINO_API.md § Configuration
 * + WEB_API.md guardrail keys). Unknown keys fall back to a generic typed input
 * inferred from the value (see `scalarMetaFor`), so the editor still renders any
 * scalar the backend returns.
 */
const SCALAR_META: Record<string, ScalarFieldMeta> = {
  // crash
  "casino.crash.house_edge_bps": {
    label: "House Edge",
    unit: "bps",
    kind: "integer",
    min: 0,
    max: 10000,
    rtpRelevant: true,
    help: "100 bps = 1 %. Ziel-RTP = 100 % − House Edge. Bewegt den House Edge – Speichern durchläuft die RTP-Guardrail.",
  },
  "casino.crash.bet_min": {
    label: "Mindesteinsatz",
    unit: "Chips",
    kind: "integer",
    min: 0,
    help: "Kleinster erlaubter Einsatz pro Runde.",
  },
  "casino.crash.bet_max": {
    label: "Höchsteinsatz",
    unit: "Chips",
    kind: "integer",
    min: 0,
    help: "Größter erlaubter Einsatz pro Runde.",
  },
  "casino.crash.betting_window_ms": {
    label: "Einsatzfenster",
    unit: "ms",
    kind: "integer",
    min: 0,
    help: "Dauer des Wettfensters, bevor die Runde startet.",
  },
  "casino.crash.tick_ms": {
    label: "Tick-Intervall",
    unit: "ms",
    kind: "integer",
    min: 1,
    help: "Abstand der Multiplikator-Ticks (Default 50 ms ≈ 20/s).",
  },
  "casino.crash.growth": {
    label: "Wachstumskurve",
    kind: "enum",
    options: GROWTH_OPTIONS,
    help: "Familie der Multiplikator-Wachstumskurve.",
  },
  "casino.crash.growth_time_constant_ms": {
    label: "Zeitkonstante τ",
    unit: "ms",
    kind: "integer",
    min: 1,
    help: "τ in M(t) = ⌊100 · exp(t/τ)⌋. Größer = langsameres Wachstum.",
  },
  // slots
  "casino.slots.model_version": {
    label: "Aktive Modell-Version",
    kind: "integer",
    min: 1,
    help: "Zeiger auf das aktive slot_model. Ein Publish setzt dies automatisch. Manuell auf eine ältere Version setzen = Rollback.",
  },
  "casino.slots.bet_min": {
    label: "Mindesteinsatz",
    unit: "Chips",
    kind: "integer",
    min: 0,
  },
  "casino.slots.bet_max": {
    label: "Höchsteinsatz",
    unit: "Chips",
    kind: "integer",
    min: 0,
  },
  // guardrail
  "casino.config.rtp_band_min_bps": {
    label: "RTP-Band Minimum",
    unit: "bps",
    kind: "integer",
    min: 0,
    max: 10000,
    help: "Untergrenze des Normalbands. Darunter braucht ein Save force + Grund.",
  },
  "casino.config.rtp_band_max_bps": {
    label: "RTP-Band Maximum",
    unit: "bps",
    kind: "integer",
    min: 0,
    max: 10000,
    help: "Obergrenze des Normalbands. Darüber (aber unter 100 %) braucht ein Save force + Grund.",
  },
  "casino.config.rtp_hard_ceiling_bps": {
    label: "Harte Obergrenze",
    unit: "bps",
    kind: "integer",
    min: 0,
    max: 10000,
    help: "Ab hier (Default 10000 = 100 %) ist Speichern nie erlaubt – auch nicht mit force.",
  },
  "casino.config.rtp_sim_spins": {
    label: "Simulations-Spins",
    kind: "integer",
    min: 1,
    help: "Anzahl Monte-Carlo-Spins zur RTP-Prüfung beim Slot-Publish.",
  },
  "casino.config.rtp_sim_timeout_ms": {
    label: "Simulations-Timeout",
    unit: "ms",
    kind: "integer",
    min: 1,
    help: "Zeitbudget der RTP-Simulation. Überschreitung → simulation_failed (nichts live).",
  },
};

/** Title-case the last key segment as a readable fallback label. */
function prettifyKey(key: string): string {
  const seg = key.split(".").pop() ?? key;
  return seg
    .replace(/_/g, " ")
    .replace(/\bbps\b/i, "(bps)")
    .replace(/\bms\b/i, "(ms)")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Metadata for a scalar key. Falls back to a generic typed input inferred from the
 * live value type, so an unknown backend key is still editable (never a raw JSON
 * blob and never a crash).
 */
export function scalarMetaFor(key: string, value: ScalarValue): ScalarFieldMeta {
  const known = SCALAR_META[key];
  if (known) return known;
  if (typeof value === "boolean") {
    return { label: prettifyKey(key), kind: "boolean" };
  }
  if (typeof value === "number") {
    return {
      label: prettifyKey(key),
      kind: Number.isInteger(value) ? "integer" : "decimal",
    };
  }
  return { label: prettifyKey(key), kind: "text" };
}

/** Human display of a raw scalar value (for the read-only view + confirm summary). */
export function formatScalarValue(key: string, value: ScalarValue): string {
  const meta = SCALAR_META[key];
  if (meta?.kind === "enum") return growthLabel(String(value));
  if (typeof value === "boolean") return value ? "an" : "aus";
  if (typeof value === "number") {
    const text = value.toLocaleString("de-DE", { maximumFractionDigits: 4 });
    return meta?.unit ? `${text} ${meta.unit}` : text;
  }
  return String(value);
}
