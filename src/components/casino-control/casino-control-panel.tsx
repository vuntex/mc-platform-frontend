"use client";

import { useState } from "react";
import { Loader2, Lock, PowerOff, Power, Wrench } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { gameLabel } from "@/lib/casino/format";
import type {
  CasinoStatusResponse,
  ControlGame,
} from "@/lib/api/casino-control-types";
import { CasinoStatusBadge } from "@/components/casino-control/casino-status-badge";
import type { PendingControl } from "@/hooks/use-casino-control";

/** A compact optional-reason input, shared by every control. */
function ReasonInput({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        Grund (optional)
      </Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="z. B. Verdacht auf Exploit"
        className="h-9"
      />
    </div>
  );
}

interface CasinoControlPanelProps {
  data: CasinoStatusResponse;
  pending: PendingControl;
  canControl: boolean;
  onToggleGame: (
    game: ControlGame,
    enabled: boolean,
    reason: string,
  ) => Promise<boolean>;
  onSetMaintenance: (maintenance: boolean, reason: string) => Promise<boolean>;
}

const TOGGLEABLE: ControlGame[] = ["CRASH", "SLOTS"];

/**
 * The operational controls: global maintenance (dominant, at the top) and the
 * per-game toggles. Closing is always the fast, one-click path (reason optional).
 * While global maintenance is on, the per-game toggles are locked — the effective
 * state is masked and global dominates, so per-game changes would be invisible.
 */
export function CasinoControlPanel({
  data,
  pending,
  canControl,
  onToggleGame,
  onSetMaintenance,
}: CasinoControlPanelProps) {
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const busy = pending !== null;

  const setReason = (key: string, v: string) =>
    setReasons((r) => ({ ...r, [key]: v }));
  const clearReason = (key: string) =>
    setReasons((r) => ({ ...r, [key]: "" }));

  const handleMaintenance = async () => {
    const ok = await onSetMaintenance(!data.maintenance, reasons.GLOBAL ?? "");
    if (ok) clearReason("GLOBAL");
  };

  const handleGame = async (game: ControlGame, enabled: boolean) => {
    const ok = await onToggleGame(game, enabled, reasons[game] ?? "");
    if (ok) clearReason(game);
  };

  return (
    <div className="space-y-4">
      {!canControl && (
        <p className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" aria-hidden />
          Dir fehlt <code>permission.casino.control</code> – du kannst den
          Zustand sehen, aber nicht umschalten.
        </p>
      )}

      {/* Global maintenance — the dominant control. */}
      <div
        className={cn(
          "rounded-lg border-2 p-4",
          data.maintenance ? "border-destructive/50" : "border-border",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-muted-foreground" aria-hidden />
              <h3 className="font-semibold">Globale Wartung</h3>
            </div>
            <p className="max-w-prose text-sm text-muted-foreground">
              Schließt das <strong>gesamte</strong> Casino. Überschreibt alle
              Einzel-Spiele – im Notfall der schnellste Weg, alles zu sperren.
            </p>
          </div>
          <Button
            variant={data.maintenance ? "outline" : "destructive"}
            disabled={!canControl || busy}
            onClick={() => void handleMaintenance()}
            className="min-w-[13rem]"
          >
            {pending === "GLOBAL" ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : data.maintenance ? (
              <Power aria-hidden />
            ) : (
              <PowerOff aria-hidden />
            )}
            {data.maintenance ? "Wartung beenden" : "Casino schließen (Wartung)"}
          </Button>
        </div>
        <div className="mt-3 max-w-md">
          <ReasonInput
            id="reason-global"
            value={reasons.GLOBAL ?? ""}
            onChange={(v) => setReason("GLOBAL", v)}
            disabled={!canControl || busy}
          />
        </div>
      </div>

      {/* Per-game toggles. */}
      <div className="grid gap-4 sm:grid-cols-2">
        {TOGGLEABLE.map((game) => {
          const view = data.games.find((g) => g.game === game);
          const status = view?.status ?? "DISABLED";
          const isOpen = status === "AVAILABLE";
          const lockedByMaintenance = data.maintenance;
          const rowBusy = busy;
          return (
            <div key={game} className="rounded-lg border p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">{gameLabel(game)}</h3>
                <CasinoStatusBadge status={status} />
              </div>

              {lockedByMaintenance ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <Lock className="h-4 w-4" aria-hidden />
                  Durch globale Wartung gesperrt.
                </p>
              ) : (
                <>
                  <div className="mt-3">
                    <ReasonInput
                      id={`reason-${game}`}
                      value={reasons[game] ?? ""}
                      onChange={(v) => setReason(game, v)}
                      disabled={!canControl || rowBusy}
                    />
                  </div>
                  <Button
                    variant={isOpen ? "outline" : "default"}
                    disabled={!canControl || rowBusy}
                    onClick={() => void handleGame(game, !isOpen)}
                    className="mt-3 w-full"
                  >
                    {pending === game ? (
                      <Loader2 className="animate-spin" aria-hidden />
                    ) : isOpen ? (
                      <PowerOff aria-hidden />
                    ) : (
                      <Power aria-hidden />
                    )}
                    {isOpen ? "Schließen" : "Öffnen"}
                  </Button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
