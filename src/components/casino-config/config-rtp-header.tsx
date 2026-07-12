"use client";

import { Clock, Percent } from "lucide-react";

import { Card } from "@/components/ui/card";
import {
  crashTargetRtpBps,
  formatBpsPercent,
} from "@/lib/casino/config-format";
import type { ConfigSnapshotResponse } from "@/lib/api/casino-config-types";

/** Read a scalar's raw value from a group by key. */
function scalarValue(
  scalars: ConfigSnapshotResponse["groups"]["crash"],
  key: string,
): number | null {
  const found = scalars.find((s) => s.key === key);
  return typeof found?.value === "number" ? found.value : null;
}

/**
 * Always-visible RTP context — the core of this editor. Shows the configured
 * TARGET RTP for each game (Crash target = 100% − house edge; Slots target =
 * active model's rtpTargetBps) plus the freshness rule, so it is never a surprise
 * that a saved change applies from the next round/spin, not mid-round.
 */
export function ConfigRtpHeader({
  snapshot,
}: {
  snapshot: ConfigSnapshotResponse;
}) {
  const houseEdgeBps = scalarValue(
    snapshot.groups.crash,
    "casino.crash.house_edge_bps",
  );
  const crashTarget = crashTargetRtpBps(houseEdgeBps);
  const slotsTarget = snapshot.activeSlotModel.rtpTargetBps;
  const slotsVersion = snapshot.activeSlotModel.version;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Percent className="h-4 w-4" aria-hidden />
          Ziel-RTP (konfiguriert)
        </div>
        <div className="flex flex-wrap gap-6">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              Crash
            </div>
            <div className="text-2xl font-semibold tabular-nums">
              {formatBpsPercent(crashTarget)}
            </div>
            <div className="text-xs text-muted-foreground">
              = 100 % − House Edge
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              Slots
            </div>
            <div className="text-2xl font-semibold tabular-nums">
              {formatBpsPercent(slotsTarget)}
            </div>
            <div className="text-xs text-muted-foreground">
              aktives Modell v{slotsVersion}
            </div>
          </div>
        </div>
      </div>

      <p className="mt-4 flex items-start gap-2 border-t pt-3 text-xs text-muted-foreground">
        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          Gespeicherte Änderungen greifen ab der{" "}
          <strong>nächsten Runde bzw. dem nächsten Spin</strong> – nie mitten in
          einer laufenden Runde. Der berechnete (simulierte) RTP wird vom Backend
          beim Speichern geprüft.
        </span>
      </p>
    </Card>
  );
}
