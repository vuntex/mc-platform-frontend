"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Lock, RotateCcw, UploadCloud } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatBpsPercent } from "@/lib/casino/config-format";
import {
  buildPublishRequest,
  draftFromActive,
  isModelDirty,
  validateDraft,
  type SlotModelDraft,
} from "@/lib/casino/slot-model";
import type {
  ActiveModel,
  SlotModelPublishRequest,
} from "@/lib/api/casino-config-types";
import type { ConfigSaveOutcome } from "@/hooks/use-casino-config";
import { RtpConfirmDialog } from "@/components/casino-config/rtp-confirm-dialog";
import { RtpGuardrailState } from "@/components/casino-config/rtp-guardrail-state";
import { SymbolPalette } from "@/components/casino-config/slot-model/symbol-palette";
import { ReelStripEditor } from "@/components/casino-config/slot-model/reel-strip-editor";
import { PaylineGrid } from "@/components/casino-config/slot-model/payline-grid";
import { PaytableMatrix } from "@/components/casino-config/slot-model/paytable-matrix";
import { NumberInput } from "@/components/casino-config/number-input";

/** Editable model-level integer field (reels, rows, target/tolerance bps). */
function ModelNumberField({
  id,
  label,
  value,
  unit,
  help,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  unit?: string;
  help?: string;
  disabled: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <NumberInput
          id={id}
          className="w-32"
          value={String(value)}
          disabled={disabled}
          onValueChange={(raw) => {
            const n = Number.parseInt(raw, 10);
            if (!Number.isNaN(n)) onChange(n);
          }}
        />
        {unit && (
          <span className="text-sm text-muted-foreground">{unit}</span>
        )}
      </div>
      {help && <p className="text-xs text-muted-foreground">{help}</p>}
    </div>
  );
}

/**
 * The structured slot-model editor: symbols, reel strips, paylines, and the
 * paytable, edited as real UI elements (no raw JSON). Publishing runs the backend
 * RTP simulation guardrail — a house-edge move, so it goes through the extra
 * confirm step first and the guardrail result is shown afterwards. A successful
 * publish creates a new immutable model version; the snapshot reload re-syncs the
 * draft. Manual rollback is done via the `model_version` scalar in the Slots form.
 */
export function SlotModelEditor({
  activeModel,
  canEdit,
  saving,
  onPublish,
  onReload,
}: {
  activeModel: ActiveModel;
  canEdit: boolean;
  saving: boolean;
  onPublish: (req: SlotModelPublishRequest) => Promise<ConfigSaveOutcome>;
  onReload: () => void;
}) {
  const [draft, setDraft] = useState<SlotModelDraft>(() =>
    draftFromActive(activeModel),
  );
  const [outcome, setOutcome] = useState<ConfigSaveOutcome | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Re-sync the draft only when a real new version lands (a publish), not on every
  // background focus-refetch — so in-progress edits are never wiped mid-edit.
  const lastVersion = useRef(activeModel.version);
  useEffect(() => {
    if (lastVersion.current !== activeModel.version) {
      lastVersion.current = activeModel.version;
      setDraft(draftFromActive(activeModel));
      setOutcome(null);
    }
  }, [activeModel]);

  const validation = useMemo(() => validateDraft(draft), [draft]);
  const dirty = useMemo(
    () => isModelDirty(draft, activeModel),
    [draft, activeModel],
  );

  const setReels = (reels: number) => {
    if (reels < 1) return;
    setDraft((d) => ({
      ...d,
      reels,
      reelStrips: Array.from({ length: reels }, (_, i) => d.reelStrips[i] ?? []),
      paylines: d.paylines.map((line) =>
        Array.from({ length: reels }, (_, i) => line[i] ?? 0),
      ),
    }));
  };

  const doPublish = async (force: boolean, reason?: string) => {
    const req = buildPublishRequest(draft, activeModel.version, force, reason);
    const res = await onPublish(req);
    setOutcome(res);
    setConfirmOpen(false);
  };

  const disabled = !canEdit || saving;
  const canPublish = canEdit && dirty && validation.ok;

  return (
    <div className="space-y-6">
      {/* Summary + model-level fields */}
      <div className="rounded-lg border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            Aktives Modell{" "}
            <strong className="text-foreground">v{activeModel.version}</strong> ·{" "}
            {activeModel.reels}×{activeModel.rows} · {activeModel.symbols.length}{" "}
            Symbole · {activeModel.paylines.length} Linien · Ziel-RTP{" "}
            {formatBpsPercent(activeModel.rtpTargetBps)}
          </div>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ModelNumberField
            id="model-reels"
            label="Walzen"
            value={draft.reels}
            disabled={disabled}
            onChange={setReels}
            help="Anzahl Walzen. Ändert die Streifen-/Linien-Struktur."
          />
          <ModelNumberField
            id="model-rows"
            label="Reihen"
            value={draft.rows}
            disabled={disabled}
            onChange={(rows) => rows >= 1 && setDraft((d) => ({ ...d, rows }))}
            help="Sichtbare Reihen pro Walze."
          />
          <ModelNumberField
            id="model-rtp-target"
            label="Ziel-RTP"
            unit="bps"
            value={draft.rtpTargetBps}
            disabled={disabled}
            onChange={(rtpTargetBps) =>
              setDraft((d) => ({ ...d, rtpTargetBps }))
            }
            help={`= ${formatBpsPercent(draft.rtpTargetBps)}`}
          />
          <ModelNumberField
            id="model-rtp-tol"
            label="RTP-Toleranz"
            unit="bps"
            value={draft.rtpToleranceBps}
            disabled={disabled}
            onChange={(rtpToleranceBps) =>
              setDraft((d) => ({ ...d, rtpToleranceBps }))
            }
          />
        </div>
      </div>

      <SymbolPalette
        draft={draft}
        onChange={setDraft}
        validation={validation}
        disabled={disabled}
      />
      <ReelStripEditor
        draft={draft}
        onChange={setDraft}
        validation={validation}
        disabled={disabled}
      />
      <PaylineGrid
        draft={draft}
        onChange={setDraft}
        validation={validation}
        disabled={disabled}
      />
      <PaytableMatrix
        draft={draft}
        onChange={setDraft}
        validation={validation}
        disabled={disabled}
      />

      {outcome && (
        <RtpGuardrailState
          outcome={outcome}
          saving={saving}
          onForce={
            outcome.kind === "out_of_band"
              ? (reason) => void doPublish(true, reason)
              : undefined
          }
          onReload={onReload}
        />
      )}

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <Button
            disabled={!canPublish || saving}
            onClick={() => setConfirmOpen(true)}
          >
            <UploadCloud aria-hidden />
            Modell veröffentlichen
          </Button>
          <Button
            variant="outline"
            disabled={!dirty || saving}
            onClick={() => {
              setDraft(draftFromActive(activeModel));
              setOutcome(null);
            }}
          >
            <RotateCcw aria-hidden />
            Verwerfen
          </Button>
          <span className="text-sm text-muted-foreground">
            {!dirty
              ? "Keine Änderungen"
              : !validation.ok
                ? `${validation.issues.length} zu behebende(s) Problem(e)`
                : "Bereit zum Veröffentlichen"}
          </span>
        </div>
      ) : (
        <p className="flex items-center gap-2 border-t pt-4 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" aria-hidden />
          Nur Lesezugriff – zum Veröffentlichen fehlt{" "}
          <code>permission.casino.config.edit</code>.
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        Ein Publish erzeugt eine neue, unveränderliche Modell-Version und läuft
        durch die RTP-Simulation. <strong>Rollback</strong>: setze im Reiter
        oben die <code>model_version</code> auf eine ältere Version.
      </p>

      <RtpConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        saving={saving}
        title="Slot-Modell veröffentlichen"
        description="Ein neues Modell bewegt den House Edge. Das Backend prüft den simulierten RTP beim Speichern."
        changes={[
          {
            label: "Ziel-RTP",
            from: formatBpsPercent(activeModel.rtpTargetBps),
            to: formatBpsPercent(draft.rtpTargetBps),
          },
          {
            label: "Symbole",
            from: String(activeModel.symbols.length),
            to: String(draft.symbols.length),
          },
          {
            label: "Gewinnlinien",
            from: String(activeModel.paylines.length),
            to: String(draft.paylines.length),
          },
        ]}
        rtpEffect={{
          oldTargetBps: activeModel.rtpTargetBps,
          newTargetBps: draft.rtpTargetBps,
        }}
        onConfirm={() => void doPublish(false)}
      />
    </div>
  );
}
