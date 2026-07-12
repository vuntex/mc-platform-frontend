"use client";

import { useMemo, useState } from "react";
import { Loader2, Lock, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  crashTargetRtpBps,
  formatScalarValue,
  scalarMetaFor,
  type ScalarFieldMeta,
} from "@/lib/casino/config-format";
import type {
  ConfigGroup,
  ScalarChange,
  ScalarValue,
  ScalarView,
} from "@/lib/api/casino-config-types";
import type { ConfigSaveOutcome, SaveOpts } from "@/hooks/use-casino-config";
import {
  RtpConfirmDialog,
  type ConfirmChangeLine,
} from "@/components/casino-config/rtp-confirm-dialog";
import { RtpGuardrailState } from "@/components/casino-config/rtp-guardrail-state";
import { NumberInput } from "@/components/casino-config/number-input";

const HOUSE_EDGE_KEY = "casino.crash.house_edge_bps";

/** Parse an input's text into a typed scalar value, or a field error. */
function parseField(
  meta: ScalarFieldMeta,
  text: string,
): { value?: ScalarValue; error?: string } {
  if (meta.kind === "integer" || meta.kind === "decimal") {
    if (text.trim() === "") return { error: "Pflichtfeld." };
    const n = Number(text);
    if (!Number.isFinite(n)) return { error: "Zahl erforderlich." };
    if (meta.kind === "integer" && !Number.isInteger(n)) {
      return { error: "Ganze Zahl erforderlich." };
    }
    if (meta.min !== undefined && n < meta.min) {
      return { error: `Muss ≥ ${meta.min} sein.` };
    }
    if (meta.max !== undefined && n > meta.max) {
      return { error: `Muss ≤ ${meta.max} sein.` };
    }
    return { value: n };
  }
  if (meta.kind === "boolean") return { value: text === "true" };
  return { value: text }; // enum / text
}

/**
 * A scalar group edited as labeled fields (never a raw JSON textarea). Only
 * changed scalars are sent, each with its own `expectedVersion` (optimistic
 * concurrency). A change that moves the house edge (crash `house_edge_bps`) goes
 * through the extra RTP-confirm step first; the backend-authoritative guardrail
 * result is then shown. Read-only when the edit node is missing.
 */
export function ScalarGroupForm({
  group,
  scalars,
  canEdit,
  saving,
  onSave,
  onReload,
}: {
  group: ConfigGroup;
  scalars: ScalarView[];
  canEdit: boolean;
  saving: boolean;
  onSave: (
    group: ConfigGroup,
    changes: ScalarChange[],
    opts: SaveOpts,
  ) => Promise<ConfigSaveOutcome>;
  onReload: () => void;
}) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<ConfigSaveOutcome | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Current text shown for a key (draft override, else the wire value stringified).
  const textFor = (s: ScalarView) =>
    draft[s.key] ?? (typeof s.value === "boolean" ? String(s.value) : String(s.value));

  // Compute the pending changes + per-field errors from the current draft.
  const { changes, errors, hasChanges } = useMemo(() => {
    const nextChanges: ScalarChange[] = [];
    const nextErrors: Record<string, string> = {};
    for (const s of scalars) {
      if (!(s.key in draft)) continue; // untouched
      const meta = scalarMetaFor(s.key, s.value);
      const parsed = parseField(meta, draft[s.key]);
      if (parsed.error) {
        nextErrors[s.key] = parsed.error;
        continue;
      }
      if (parsed.value !== s.value) {
        nextChanges.push({
          key: s.key,
          value: parsed.value as ScalarValue,
          expectedVersion: s.version,
        });
      }
    }
    return {
      changes: nextChanges,
      errors: nextErrors,
      hasChanges: nextChanges.length > 0,
    };
  }, [draft, scalars]);

  const rtpRelevant = changes.some(
    (c) => scalarMetaFor(c.key, c.value).rtpRelevant,
  );

  const doSave = async (opts: SaveOpts) => {
    const res = await onSave(group, changes, opts);
    setOutcome(res);
    setConfirmOpen(false);
    if (res.kind === "success") setDraft({}); // reset to fresh (reloaded) values
  };

  const onSaveClick = () => {
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    if (!hasChanges) {
      setOutcome(null);
      return;
    }
    if (rtpRelevant) {
      setConfirmOpen(true);
    } else {
      void doSave({ force: false });
    }
  };

  // Confirm-dialog framing: old->new per changed key + the house-edge RTP effect.
  const confirmLines: ConfirmChangeLine[] = changes.map((c) => {
    const base = scalars.find((s) => s.key === c.key)!;
    return {
      label: scalarMetaFor(c.key, c.value).label,
      from: formatScalarValue(c.key, base.value),
      to: formatScalarValue(c.key, c.value),
    };
  });
  const houseEdgeChange = changes.find((c) => c.key === HOUSE_EDGE_KEY);
  const houseEdgeBase = scalars.find((s) => s.key === HOUSE_EDGE_KEY);
  const rtpEffect =
    houseEdgeChange && houseEdgeBase
      ? {
          oldTargetBps: crashTargetRtpBps(
            typeof houseEdgeBase.value === "number" ? houseEdgeBase.value : null,
          ),
          newTargetBps: crashTargetRtpBps(
            typeof houseEdgeChange.value === "number"
              ? houseEdgeChange.value
              : null,
          ),
        }
      : undefined;

  return (
    <div className="space-y-4">
      <div className="grid gap-5 sm:grid-cols-2">
        {scalars.map((s) => {
          const meta = scalarMetaFor(s.key, s.value);
          const value = textFor(s);
          const err = fieldErrors[s.key];
          const inputId = `scalar-${s.key}`;
          return (
            <div key={s.key} className="space-y-1.5">
              <Label htmlFor={inputId} className="flex items-center gap-2">
                {meta.label}
                {meta.rtpRelevant && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400">
                    RTP
                  </span>
                )}
              </Label>

              {meta.kind === "enum" ? (
                <Select
                  value={value}
                  onValueChange={(v) =>
                    setDraft((d) => ({ ...d, [s.key]: v }))
                  }
                  disabled={!canEdit || saving}
                >
                  <SelectTrigger id={inputId}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(meta.options ?? []).map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : meta.kind === "boolean" ? (
                <div className="flex gap-2">
                  {["true", "false"].map((v) => (
                    <Button
                      key={v}
                      type="button"
                      size="sm"
                      variant={value === v ? "default" : "outline"}
                      disabled={!canEdit || saving}
                      onClick={() => setDraft((d) => ({ ...d, [s.key]: v }))}
                    >
                      {v === "true" ? "An" : "Aus"}
                    </Button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <NumberInput
                    id={inputId}
                    grouping={meta.kind === "integer"}
                    value={value}
                    onValueChange={(raw) =>
                      setDraft((d) => ({ ...d, [s.key]: raw }))
                    }
                    disabled={!canEdit || saving}
                    aria-invalid={err ? true : undefined}
                    aria-describedby={meta.help ? `${inputId}-help` : undefined}
                  />
                  {meta.unit && (
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {meta.unit}
                    </span>
                  )}
                </div>
              )}

              {meta.help && (
                <p id={`${inputId}-help`} className="text-xs text-muted-foreground">
                  {meta.help}
                </p>
              )}
              {err && (
                <p role="alert" className="text-xs text-destructive">
                  {err}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {outcome && (
        <RtpGuardrailState
          outcome={outcome}
          saving={saving}
          onForce={
            outcome.kind === "out_of_band"
              ? (reason) => void doSave({ force: true, reason })
              : undefined
          }
          onReload={onReload}
        />
      )}

      {canEdit ? (
        <div className="flex items-center gap-3">
          <Button onClick={onSaveClick} disabled={saving || !hasChanges}>
            {saving ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Save aria-hidden />
            )}
            Speichern
          </Button>
          <span className="text-sm text-muted-foreground">
            {hasChanges
              ? `${changes.length} ungespeicherte Änderung(en)`
              : "Keine ungespeicherten Änderungen"}
          </span>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" aria-hidden />
          Nur Lesezugriff – zum Bearbeiten fehlt{" "}
          <code>permission.casino.config.edit</code>.
        </p>
      )}

      <RtpConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        saving={saving}
        changes={confirmLines}
        rtpEffect={rtpEffect}
        onConfirm={() => void doSave({ force: false })}
      />
    </div>
  );
}
