"use client";

import type {
  PunishmentTemplateAdminResponse,
  PunishmentTemplateWriteRequest,
} from "@/lib/api/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/* --- type & level metadata -------------------------------------------- */

export const TYPE_OPTIONS = [
  { value: "WARN", label: "Verwarnung" },
  { value: "MUTE", label: "Mute" },
  { value: "BAN", label: "Ban" },
] as const;

export const LEVEL_OPTIONS = [
  { value: "LOW", label: "Niedrig" },
  { value: "MEDIUM", label: "Mittel" },
  { value: "HIGH", label: "Hoch" },
] as const;

export function typeLabel(type: string): string {
  return TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type;
}

export function levelLabel(level: string): string {
  return LEVEL_OPTIONS.find((o) => o.value === level)?.label ?? level;
}

/** Tailwind classes for a level badge: green LOW, amber MEDIUM, red HIGH. */
export function levelBadgeClass(level: string): string {
  switch (level) {
    case "LOW":
      return "border-emerald-500/40 text-emerald-600 dark:text-emerald-400";
    case "MEDIUM":
      return "border-amber-500/40 text-amber-600 dark:text-amber-400";
    case "HIGH":
      return "border-red-500/40 text-red-600 dark:text-red-400";
    default:
      return "";
  }
}

/** MUTE/BAN may carry a duration (temporary) or none (permanent); WARN never does. */
export function allowsDuration(type: string): boolean {
  return type !== "WARN";
}

/* --- duration parsing / formatting ------------------------------------ */

const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

/**
 * Parse a friendly duration ("7d", "12h", "1d12h", "30m") to milliseconds.
 * Empty is valid (→ null = permanent). Any stray characters make it invalid.
 */
export function parseDuration(input: string): { ms: number | null; valid: boolean } {
  const compact = input.trim().toLowerCase().replace(/\s+/g, "");
  if (!compact) return { ms: null, valid: true };
  const re = /(\d+)([smhdw])/g;
  let total = 0;
  let matched = false;
  let match: RegExpExecArray | null;
  while ((match = re.exec(compact)) !== null) {
    matched = true;
    total += Number(match[1]) * UNIT_MS[match[2]];
  }
  if (!matched || compact.replace(/(\d+)([smhdw])/g, "").length > 0) {
    return { ms: null, valid: false };
  }
  return { ms: total, valid: true };
}

/** Format milliseconds back to a compact "1d 12h" string ("" for 0). */
export function formatDuration(ms: number): string {
  if (ms <= 0) return "";
  const units: Array<[string, number]> = [
    ["w", 604_800_000],
    ["d", 86_400_000],
    ["h", 3_600_000],
    ["m", 60_000],
    ["s", 1000],
  ];
  let rest = ms;
  const parts: string[] = [];
  for (const [unit, size] of units) {
    const n = Math.floor(rest / size);
    if (n > 0) {
      parts.push(`${n}${unit}`);
      rest -= n * size;
    }
  }
  return parts.join(" ");
}

/* --- form state <-> DTO ----------------------------------------------- */

export interface TemplateFormState {
  name: string;
  description: string;
  type: string;
  level: string;
  defaultReason: string;
  duration: string;
  overridePermission: string;
  active: boolean;
}

export function emptyTemplateForm(): TemplateFormState {
  return {
    name: "",
    description: "",
    type: "WARN",
    level: "LOW",
    defaultReason: "",
    duration: "",
    overridePermission: "",
    active: true,
  };
}

export function templateToForm(t: PunishmentTemplateAdminResponse): TemplateFormState {
  return {
    name: t.name,
    description: t.description ?? "",
    type: t.type,
    level: t.level,
    defaultReason: t.defaultReason,
    duration: t.durationMillis > 0 ? formatDuration(t.durationMillis) : "",
    overridePermission: t.overridePermission ?? "",
    active: t.active,
  };
}

function orNull(value: string): string | null {
  const t = value.trim();
  return t.length ? t : null;
}

export function formToWriteRequest(
  form: TemplateFormState,
  expectedVersion: number | null,
): PunishmentTemplateWriteRequest {
  const parsed = parseDuration(form.duration);
  return {
    name: form.name.trim(),
    description: orNull(form.description),
    type: form.type,
    defaultReason: form.defaultReason.trim(),
    durationMillis: allowsDuration(form.type) ? parsed.ms : null,
    level: form.level,
    overridePermission: orNull(form.overridePermission),
    active: form.active,
    expectedVersion,
  };
}

/** Client-side comfort validation; the backend stays authoritative (422). */
export function validateTemplate(form: TemplateFormState): string | null {
  if (!form.name.trim()) return "Ein Name ist erforderlich.";
  if (!form.defaultReason.trim()) return "Ein Standard-Grund ist erforderlich.";
  if (allowsDuration(form.type) && !parseDuration(form.duration).valid) {
    return "Ungültige Dauer. Beispiele: 7d, 12h, 30m — leer lassen für permanent.";
  }
  return null;
}

/* --- component -------------------------------------------------------- */

interface TemplateFormProps {
  value: TemplateFormState;
  onChange: (value: TemplateFormState) => void;
  disabled?: boolean;
}

export function TemplateForm({ value, onChange, disabled }: TemplateFormProps) {
  function set<K extends keyof TemplateFormState>(key: K, v: TemplateFormState[K]) {
    onChange({ ...value, [key]: v });
  }

  const timeBound = allowsDuration(value.type);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="tpl-name">Name</Label>
          <Input
            id="tpl-name"
            value={value.name}
            onChange={(e) => set("name", e.target.value)}
            disabled={disabled}
            placeholder="z. B. Mute II"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tpl-type">Typ</Label>
          <Select value={value.type} onValueChange={(v) => set("type", v)} disabled={disabled}>
            <SelectTrigger id="tpl-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="tpl-description">Beschreibung (intern)</Label>
        <Textarea
          id="tpl-description"
          value={value.description}
          onChange={(e) => set("description", e.target.value)}
          disabled={disabled}
          rows={2}
          placeholder="Info fürs Team – nicht für den bestraften Spieler sichtbar."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="tpl-level">Stufe</Label>
          <Select value={value.level} onValueChange={(v) => set("level", v)} disabled={disabled}>
            <SelectTrigger id="tpl-level">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEVEL_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Wer diese Stufe (oder höher) freigeschaltet hat, darf die Vorlage anwenden.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="tpl-duration">Dauer</Label>
          <Input
            id="tpl-duration"
            value={value.duration}
            onChange={(e) => set("duration", e.target.value)}
            disabled={disabled || !timeBound}
            placeholder={timeBound ? "z. B. 7d, 12h — leer = permanent" : "—"}
          />
          <p className="text-xs text-muted-foreground">
            {timeBound
              ? "Leer = permanent. Einheiten: s, m, h, d, w."
              : "Für eine Verwarnung nicht anwendbar."}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="tpl-reason">Standard-Grund</Label>
        <Textarea
          id="tpl-reason"
          value={value.defaultReason}
          onChange={(e) => set("defaultReason", e.target.value)}
          disabled={disabled}
          rows={2}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="tpl-override">Permission-Override (optional)</Label>
        <Input
          id="tpl-override"
          value={value.overridePermission}
          onChange={(e) => set("overridePermission", e.target.value)}
          disabled={disabled}
          placeholder="leer = per Stufe gaten"
        />
        <p className="text-xs text-muted-foreground">
          Wenn gesetzt, ersetzt diese Permission die Stufen-Prüfung.
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-input"
          checked={value.active}
          onChange={(e) => set("active", e.target.checked)}
          disabled={disabled}
        />
        Aktiv
      </label>
    </div>
  );
}
