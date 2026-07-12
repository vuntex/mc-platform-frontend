"use client";

import { AlertTriangle } from "lucide-react";

import {
  classifyRtpBand,
  formatBpsPercent,
  gameLabel,
} from "@/lib/casino/format";
import { CasinoEmpty } from "@/components/casino/casino-states";
import type { ServerGameStatsBlock } from "@/lib/api/casino-types";

/**
 * Server-wide anomaly list: the games whose RTP is flagged outside the tolerance
 * band (FR-008). Server-side, RTP deviation is the only anomaly signal the
 * contract exposes (a per-player anomalyFlag exists on the player surface). This
 * is a filtered view of the same flags shown in the RTP table — no new source.
 */
export function CasinoAnomalies({
  perGame,
}: {
  perGame: ServerGameStatsBlock[];
}) {
  const flagged = perGame.filter(
    (g) =>
      classifyRtpBand(
        g.stats.realRtpBps,
        g.targetRtpBps,
        g.toleranceBps,
        g.rtpDeviationFlagged,
      ) === "out-of-band",
  );

  if (flagged.length === 0) {
    return <CasinoEmpty label="Keine Auffälligkeiten – alle Spiele in Toleranz." />;
  }

  return (
    <ul className="space-y-2">
      {flagged.map((g) => (
        <li
          key={g.game}
          className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-destructive"
            aria-hidden
          />
          <span className="font-medium">{gameLabel(g.game)}</span>
          <span className="text-muted-foreground">
            realer RTP {formatBpsPercent(g.stats.realRtpBps)} vs. Ziel{" "}
            {formatBpsPercent(g.targetRtpBps)} — außerhalb des Toleranzbands
          </span>
        </li>
      ))}
    </ul>
  );
}
