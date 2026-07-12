"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  OctagonX,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatBpsPercent } from "@/lib/casino/config-format";
import type { ConfigSaveOutcome } from "@/hooks/use-casino-config";
import { VersionConflictNotice } from "@/components/casino-config/version-conflict-notice";

/**
 * Renders the outcome of a save/publish as an unmistakable state — the visible
 * half of the backend-authoritative RTP guardrail. Success shows the computed
 * RTP; an out-of-band block offers a forced retry (with a mandatory reason); a
 * hard block (>= 100%) is never forceable; a version conflict routes to the
 * reload-and-reapply notice.
 */
export function RtpGuardrailState({
  outcome,
  saving,
  onForce,
  onReload,
}: {
  outcome: ConfigSaveOutcome;
  saving: boolean;
  /** Re-submit with force=true + reason (only used for `out_of_band`). */
  onForce?: (reason: string) => void;
  /** Reload the snapshot after a version conflict. */
  onReload?: () => void;
}) {
  const [forceReason, setForceReason] = useState("");

  switch (outcome.kind) {
    case "success":
      return (
        <Alert variant="success" aria-live="polite">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>
            {outcome.verdict === "WARN"
              ? "Gespeichert (erzwungen)"
              : "Gespeichert"}
          </AlertTitle>
          <AlertDescription className="space-y-1">
            <p>{outcome.message}</p>
            {outcome.computedRtpBps !== null && (
              <p className="tabular-nums">
                Berechneter RTP:{" "}
                <strong>{formatBpsPercent(outcome.computedRtpBps)}</strong>
                {typeof outcome.spins === "number" && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {outcome.spins.toLocaleString("de-DE")} Simulations-Spins
                  </span>
                )}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Wirksam ab der nächsten Runde / dem nächsten Spin.
            </p>
          </AlertDescription>
        </Alert>
      );

    case "hard_block":
      return (
        <Alert variant="destructive" aria-live="assertive">
          <OctagonX className="h-4 w-4" />
          <AlertTitle>Speichern blockiert – RTP zu hoch</AlertTitle>
          <AlertDescription className="space-y-1">
            <p>
              Der berechnete RTP liegt bei <strong>100 % oder höher</strong> und
              liegt damit außerhalb des zulässigen Bands. Das ist nie zulässig und
              kann <strong>nicht erzwungen</strong> werden. Es wurde nichts
              übernommen.
            </p>
            {outcome.backendMessage && (
              <p className="text-xs text-muted-foreground">
                Backend: {outcome.backendMessage}
              </p>
            )}
          </AlertDescription>
        </Alert>
      );

    case "out_of_band":
      return (
        <Alert variant="destructive" aria-live="assertive">
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>Speichern blockiert – RTP außerhalb des Bands</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              Der berechnete RTP liegt außerhalb des zulässigen Normalbands (aber
              unter 100 %). Es wurde noch nichts übernommen.
            </p>
            {outcome.backendMessage && (
              <p className="text-xs text-muted-foreground">
                Backend: {outcome.backendMessage}
              </p>
            )}
            {onForce && (
              <div className="space-y-2 rounded-md border border-destructive/40 bg-background/60 p-3">
                <Label htmlFor="rtp-force-reason">
                  Begründung für das erzwungene Speichern{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="rtp-force-reason"
                  value={forceReason}
                  onChange={(e) => setForceReason(e.target.value)}
                  placeholder="Pflichtangabe – wird als erzwungene Änderung protokolliert (forced=true)."
                  aria-required
                  disabled={saving}
                />
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={saving || forceReason.trim().length === 0}
                  onClick={() => onForce(forceReason)}
                >
                  {saving && <Loader2 className="animate-spin" aria-hidden />}
                  Trotzdem speichern (erzwingen)
                </Button>
              </div>
            )}
          </AlertDescription>
        </Alert>
      );

    case "simulation_failed":
      return (
        <Alert variant="destructive" aria-live="assertive">
          <TriangleAlert className="h-4 w-4" />
          <AlertTitle>Simulation nicht abgeschlossen</AlertTitle>
          <AlertDescription>
            {outcome.message} Es wurde nichts live geschaltet – bitte erneut
            versuchen.
          </AlertDescription>
        </Alert>
      );

    case "version_conflict":
      return (
        <VersionConflictNotice
          onReload={() => onReload?.()}
          reloading={saving}
        />
      );

    case "invalid":
    case "error":
    default:
      return (
        <Alert variant="destructive" aria-live="assertive">
          <TriangleAlert className="h-4 w-4" />
          <AlertTitle>
            {outcome.kind === "invalid"
              ? "Ungültige Werte"
              : "Speichern fehlgeschlagen"}
          </AlertTitle>
          <AlertDescription>{outcome.message}</AlertDescription>
        </Alert>
      );
  }
}
