"use client";

import { Loader2, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatBpsPercent } from "@/lib/casino/config-format";

export interface ConfirmChangeLine {
  label: string;
  from: string;
  to: string;
}

/**
 * The extra confirmation step for a house-edge-relevant change (crash house edge
 * or a slot-model publish). It names the change and, when known, the effect on the
 * TARGET RTP (old → new). The BACKEND computes and verifies the actual RTP on save
 * (there is no preview endpoint), so this deliberately frames the target, and the
 * result state reports the computed value afterwards. No blind save on a change
 * that moves the house edge.
 */
export function RtpConfirmDialog({
  open,
  onOpenChange,
  saving,
  title = "Änderung am House Edge bestätigen",
  description = "Diese Änderung bewegt den House Edge. Prüfe den Effekt, bevor du speicherst.",
  changes,
  rtpEffect,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saving: boolean;
  title?: string;
  description?: string;
  changes: ConfirmChangeLine[];
  /** Old/new TARGET RTP in bps (null = not applicable / unknown). */
  rtpEffect?: { oldTargetBps: number | null; newTargetBps: number | null };
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return; // don't close mid-request
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" aria-hidden />
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {rtpEffect &&
          (rtpEffect.oldTargetBps !== null || rtpEffect.newTargetBps !== null) && (
            <div className="rounded-md border bg-muted/40 p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Ziel-RTP
              </div>
              <div className="mt-1 flex items-center gap-2 text-lg font-semibold tabular-nums">
                <span>{formatBpsPercent(rtpEffect.oldTargetBps)}</span>
                <span aria-hidden>→</span>
                <span>{formatBpsPercent(rtpEffect.newTargetBps)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Der tatsächlich berechnete/simulierte RTP wird vom Backend beim
                Speichern geprüft und danach angezeigt.
              </p>
            </div>
          )}

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {changes.map((c) => (
            <div key={c.label} className="contents">
              <dt className="text-muted-foreground">{c.label}</dt>
              <dd className="tabular-nums">
                <span className="text-muted-foreground line-through">
                  {c.from}
                </span>{" "}
                → <strong>{c.to}</strong>
              </dd>
            </div>
          ))}
        </dl>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Abbrechen
          </Button>
          <Button onClick={onConfirm} disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden />}
            Speichern
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
