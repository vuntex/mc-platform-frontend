"use client";

import { useState } from "react";
import { ArrowLeft, Coins, Loader2, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatChips } from "@/lib/casino/format";
import { newIdempotencyKey } from "@/lib/api/economy";
import { useChipAdjustment } from "@/hooks/use-chip-adjustment";
import {
  directionLabel,
  projectedBalance,
  REASON_MAX_LENGTH,
  validateAdjustment,
  wouldOverdraw,
} from "@/lib/economy/adjustment";
import type {
  AdjustChipsResponse,
  AdjustDirection,
} from "@/lib/api/economy-types";

interface ChipAdjustmentDialogProps {
  player: { uuid: string; name: string };
  /** Current CHIPS balance (smallest unit). Absent balance row = 0. */
  currentBalance: number;
  /** Called with the fresh authoritative result after a successful booking. */
  onSuccess: (result: AdjustChipsResponse) => void;
}

const DIRECTIONS: readonly AdjustDirection[] = ["CREDIT", "DEBIT"];

/**
 * Manual chip-adjustment action. A real balance change, so it is deliberately
 * two-step: enter (direction / amount / reason), then CONFIRM the exact effect
 * before applying — no blind submit. A fresh idempotency key is minted when the
 * operator advances to the confirm step and reused across retries of that same
 * intent, so a double-click / network retry cannot double-book. The button is
 * disabled while in flight; success and failure are reported unambiguously (the
 * success feedback lives on the tab so it persists after the dialog closes).
 */
export function ChipAdjustmentDialog({
  player,
  currentBalance,
  onSuccess,
}: ChipAdjustmentDialogProps) {
  const { submit, pending, error, clearError } = useChipAdjustment(player.uuid);

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [direction, setDirection] = useState<AdjustDirection>("CREDIT");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  // One idempotency key per intended adjustment (null until the confirm step).
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);

  const v = validateAdjustment({ direction, amount, reason });

  const reset = () => {
    setStep("form");
    setDirection("CREDIT");
    setAmount("");
    setReason("");
    setIdempotencyKey(null);
    clearError();
  };

  const handleOpenChange = (next: boolean) => {
    if (pending) return; // never close mid-request
    setOpen(next);
    if (!next) reset();
  };

  const goToConfirm = () => {
    if (!v.valid) return;
    clearError();
    // Fresh key: this is a new intended adjustment.
    setIdempotencyKey(newIdempotencyKey());
    setStep("confirm");
  };

  const backToForm = () => {
    // Editing the values changes the intent → drop the key (a new one is minted
    // on the next confirm) so an edited adjustment never rides an old key.
    setIdempotencyKey(null);
    clearError();
    setStep("form");
  };

  const handleConfirm = async () => {
    if (v.amount === null || !idempotencyKey) return;
    const result = await submit({
      direction,
      amount: v.amount,
      reason: v.reason,
      idempotencyKey,
    });
    if (result) {
      onSuccess(result);
      setOpen(false);
      reset();
    }
    // On failure the dialog stays on the confirm step; the SAME key is retained,
    // so a retry replays idempotently instead of double-booking.
  };

  const projected =
    v.amount !== null ? projectedBalance(currentBalance, direction, v.amount) : null;
  const overdraw =
    v.amount !== null && wouldOverdraw(currentBalance, direction, v.amount);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Coins aria-hidden />
        Chips anpassen …
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          {step === "form" ? (
            <>
              <DialogHeader>
                <DialogTitle>Chips anpassen</DialogTitle>
                <DialogDescription>
                  Korrigiere das CHIPS-Guthaben von{" "}
                  <span className="font-medium text-foreground">
                    {player.name}
                  </span>
                  . Aktuell:{" "}
                  <span className="font-medium tabular-nums text-foreground">
                    {formatChips(currentBalance)} Chips
                  </span>
                  .
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                {/* Direction */}
                <div className="space-y-2">
                  <span className="text-sm font-medium">Richtung</span>
                  <div
                    role="radiogroup"
                    aria-label="Richtung der Anpassung"
                    className="grid grid-cols-2 gap-2"
                  >
                    {DIRECTIONS.map((d) => {
                      const active = direction === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setDirection(d)}
                          className={`flex flex-col items-start rounded-md border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                            active
                              ? "border-primary bg-primary/5 ring-1 ring-primary"
                              : "border-input hover:bg-accent hover:text-accent-foreground"
                          }`}
                        >
                          <span className="font-medium">{directionLabel(d)}</span>
                          <span className="text-xs text-muted-foreground">
                            {d === "CREDIT"
                              ? "Chips gutschreiben"
                              : "Chips abziehen"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Amount */}
                <div className="space-y-2">
                  <Label htmlFor="adjust-amount">Betrag (Chips)</Label>
                  <Input
                    id="adjust-amount"
                    inputMode="numeric"
                    autoComplete="off"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="z. B. 5000"
                    aria-required
                    aria-invalid={v.amountError !== null}
                    aria-describedby={
                      v.amountError ? "adjust-amount-error" : undefined
                    }
                  />
                  {v.amountError && (
                    <p
                      id="adjust-amount-error"
                      role="alert"
                      className="text-sm text-destructive"
                    >
                      {v.amountError}
                    </p>
                  )}
                </div>

                {/* Reason (mandatory) */}
                <div className="space-y-2">
                  <Label htmlFor="adjust-reason">
                    Grund <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="adjust-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Pflichtangabe – z. B. Erstattung Bug #1234"
                    aria-required
                    aria-invalid={v.reasonError !== null}
                    aria-describedby={
                      v.reasonError ? "adjust-reason-error" : undefined
                    }
                    maxLength={REASON_MAX_LENGTH}
                  />
                  {v.reasonError && (
                    <p
                      id="adjust-reason-error"
                      role="alert"
                      className="text-sm text-destructive"
                    >
                      {v.reasonError}
                    </p>
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                >
                  Abbrechen
                </Button>
                <Button onClick={goToConfirm} disabled={!v.valid}>
                  Weiter
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Anpassung bestätigen</DialogTitle>
                <DialogDescription>
                  Bitte prüfe den Effekt, bevor er angewendet wird. Dies ändert
                  ein echtes Guthaben.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="rounded-md border bg-muted/40 p-4 text-sm">
                  <p>
                    <span className="font-semibold">
                      {directionLabel(direction)} von{" "}
                      {v.amount !== null ? formatChips(v.amount) : "—"} Chips
                    </span>{" "}
                    an{" "}
                    <span className="font-medium">{player.name}</span>.
                  </p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">
                    <span className="font-medium text-foreground">Grund:</span>{" "}
                    {v.reason}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                  <dt className="text-muted-foreground">Aktuelles Guthaben</dt>
                  <dd className="text-right tabular-nums">
                    {formatChips(currentBalance)} Chips
                  </dd>
                  <dt className="text-muted-foreground">Neues Guthaben</dt>
                  <dd className="text-right font-medium tabular-nums">
                    {projected !== null ? `${formatChips(projected)} Chips` : "—"}
                  </dd>
                </dl>

                {overdraw && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    <TriangleAlert
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden
                    />
                    Der Abzug übersteigt das bekannte Guthaben. Das Guthaben wird
                    nie negativ – der Server lehnt den Abzug dann ab und bucht
                    nichts.
                  </p>
                )}

                {error && (
                  <p
                    role="alert"
                    aria-live="assertive"
                    className="flex items-start gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    <TriangleAlert
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden
                    />
                    {error}
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={backToForm} disabled={pending}>
                  <ArrowLeft aria-hidden />
                  Zurück
                </Button>
                <Button onClick={() => void handleConfirm()} disabled={pending}>
                  {pending && <Loader2 className="animate-spin" aria-hidden />}
                  {directionLabel(direction)} buchen
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
