"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HelpBadge } from "@/components/casino/help-badge";
import {
  classifyRtpBand,
  formatBpsPercent,
  gameLabel,
  rtpBandHelp,
  rtpBandLabel,
  type RtpBand,
} from "@/lib/casino/format";
import type { ServerGameStatsBlock } from "@/lib/api/casino-types";

const BADGE_VARIANT: Record<
  RtpBand,
  "secondary" | "destructive" | "outline"
> = {
  "in-tolerance": "secondary",
  "out-of-band": "destructive",
  "not-computable": "outline",
};

/**
 * The RTP deviation indicator badge (in tolerance / out of band / not computable),
 * with a tooltip explaining what the state means and why it can be out of band.
 */
export function RtpBandBadge({ band }: { band: RtpBand }) {
  const label = rtpBandLabel(band);
  return (
    <HelpBadge
      label={label}
      variant={BADGE_VARIANT[band]}
      ariaLabel={`RTP-Status: ${label}`}
      help={rtpBandHelp(band)}
    />
  );
}

/**
 * Per-game real RTP vs configured target RTP with the tolerance-band indicator —
 * the central tuning/integrity signal (FR-006). The band is a pure comparison of
 * backend-supplied real/target against the backend tolerance; RTP with handle=0
 * shows "nicht berechenbar", never 0 %.
 */
export function CasinoRtpTable({ perGame }: { perGame: ServerGameStatsBlock[] }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Spiel</TableHead>
            <TableHead className="text-right">Realer RTP</TableHead>
            <TableHead className="text-right">Ziel-RTP</TableHead>
            <TableHead className="text-right">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {perGame.map((g) => {
            const band = classifyRtpBand(
              g.stats.realRtpBps,
              g.targetRtpBps,
              g.toleranceBps,
              g.rtpDeviationFlagged,
            );
            return (
              <TableRow key={g.game}>
                <TableCell className="font-medium">{gameLabel(g.game)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatBpsPercent(g.stats.realRtpBps)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatBpsPercent(g.targetRtpBps)}
                </TableCell>
                <TableCell className="text-right">
                  <RtpBandBadge band={band} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
