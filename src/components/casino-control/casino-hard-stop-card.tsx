"use client";

import { useState } from "react";
import { Loader2, OctagonX, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatChips } from "@/lib/casino/format";
import type { HardStopResponse } from "@/lib/api/casino-control-types";

interface CasinoHardStopCardProps {
  /** True while the hard-stop request is in flight. */
  running: boolean;
  /** Whether any other command is in flight (locks the trigger). */
  busy: boolean;
  onHardStop: (reason: string) => Promise<HardStopResponse | null>;
}

/**
 * The destructive emergency action, deliberately set apart (own bordered card,
 * destructive color) so it is never confused with a routine toggle. A confirm
 * dialog states in plain words what will happen and REQUIRES a reason (the
 * backend rejects an empty one anyway). On success it shows exactly what was
 * aborted and refunded, so the money-moving effect is never ambiguous.
 */
export function CasinoHardStopCard({
  running,
  busy,
  onHardStop,
}: CasinoHardStopCardProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<HardStopResponse | null>(null);
  const [failed, setFailed] = useState(false);

  const reset = () => {
    setReason("");
    setResult(null);
    setFailed(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (running) return; // don't let the dialog close mid-request
    setOpen(next);
    if (!next) reset();
  };

  const handleConfirm = async () => {
    setFailed(false);
    const res = await onHardStop(reason);
    if (res) {
      setResult(res);
    } else {
      setFailed(true);
    }
  };

  const canConfirm = reason.trim().length > 0 && !running;

  return (
    <div className="rounded-lg border-2 border-destructive/50 bg-destructive/5 p-5">
      <div className="flex items-start gap-3">
        <OctagonX className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden />
        <div className="space-y-1">
          <h3 className="font-semibold text-destructive">
            Crash Hard-Stop (Notfall)
          </h3>
          <p className="max-w-prose text-sm text-muted-foreground">
            Bricht die <strong>laufende</strong> Crash-Runde sofort ab und
            erstattet alle aktiven (nicht ausgecashten) Einsätze. Crash bleibt
            danach deaktiviert. Nur im Notfall verwenden.
          </p>
        </div>
      </div>

      <Button
        variant="destructive"
        className="mt-4"
        disabled={busy}
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        <OctagonX aria-hidden />
        Crash Hard-Stop …
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          {result ? (
            <>
              <DialogHeader>
                <DialogTitle>Hard-Stop ausgeführt</DialogTitle>
                <DialogDescription>
                  {result.roundId
                    ? "Die laufende Runde wurde abgebrochen und aktive Einsätze wurden erstattet."
                    : "Es lief keine Runde – es wurde nichts erstattet. Crash ist deaktiviert."}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Abgebrochene Runde</dt>
                <dd className="truncate font-mono text-xs" title={result.roundId ?? undefined}>
                  {result.roundId ?? "—"}
                </dd>
                <dt className="text-muted-foreground">Erstattete Einsätze</dt>
                <dd className="tabular-nums">{result.refundedBets}</dd>
                <dt className="text-muted-foreground">Erstatteter Betrag</dt>
                <dd className="tabular-nums">{formatChips(result.refundedAmount)} Chips</dd>
              </dl>
              <DialogFooter>
                <Button onClick={() => handleOpenChange(false)}>Schließen</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-destructive">
                  <TriangleAlert className="h-5 w-5" aria-hidden />
                  Crash Hard-Stop bestätigen
                </DialogTitle>
                <DialogDescription>
                  Dies bricht die laufende Runde ab und erstattet aktive
                  Einsätze. Die Aktion kann nicht rückgängig gemacht werden.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2">
                <Label htmlFor="hard-stop-reason">
                  Grund <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="hard-stop-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Pflichtangabe – z. B. bestätigter Exploit in Runde X"
                  aria-required
                  disabled={running}
                />
                {failed && (
                  <p role="alert" className="text-sm text-destructive">
                    Der Hard-Stop ist fehlgeschlagen. Details siehe Meldung auf
                    der Seite.
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={running}
                >
                  Abbrechen
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => void handleConfirm()}
                  disabled={!canConfirm}
                >
                  {running && <Loader2 className="animate-spin" aria-hidden />}
                  Runde abbrechen &amp; erstatten
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
