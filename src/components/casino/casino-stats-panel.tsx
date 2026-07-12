"use client";

import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RtpBandBadge } from "@/components/casino/casino-rtp-table";
import {
  classifyRtpBand,
  formatBpsPercent,
  formatChips,
  formatMultiplier,
} from "@/lib/casino/format";
import type {
  AdminGameStatsBlock,
  AdminStatsBlock,
} from "@/lib/api/casino-types";

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * Net-first stats block, reused for the player's total and each per-game block
 * (FR-010/FR-011). Net leads (honest: negative = loss). When a per-game `game`
 * block is passed, the RTP band and the game-specific rows (Crash: cashout/busts,
 * Slots: best win) are shown; `null` fields render as "—". No client aggregation.
 */
export function CasinoStatsPanel({
  title,
  block,
  game,
}: {
  title: string;
  block: AdminStatsBlock;
  game?: AdminGameStatsBlock;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {game && (
          <RtpBandBadge
            band={classifyRtpBand(
              game.realRtpBps,
              game.targetRtpBps,
              game.toleranceBps,
              game.rtpDeviationFlagged,
            )}
          />
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-xs text-muted-foreground">Netto</p>
          <p className="text-2xl font-semibold tabular-nums">
            {formatChips(block.net)}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Stat label="Einsatzvolumen" value={formatChips(block.handle)} />
          <Stat label="Ausgezahlt" value={formatChips(block.totalPayout)} />
          <Stat label="Hausgewinn" value={formatChips(block.houseProfit)} />
          <Stat label="Plays" value={block.plays} />
          <Stat label="Trefferquote" value={formatBpsPercent(block.hitRateBps)} />
          <Stat label="Größter Gewinn" value={formatChips(block.biggestWin)} />
          {game && (
            <Stat label="Realer RTP" value={formatBpsPercent(game.realRtpBps)} />
          )}
        </dl>

        {game?.game === "CRASH" && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-3 sm:grid-cols-3">
            <Stat
              label="Höchster Cashout"
              value={formatMultiplier(game.highestCashoutMult)}
            />
            <Stat
              label="Ø Cashout"
              value={formatMultiplier(game.avgCashoutMult)}
            />
            <Stat label="Busts" value={game.bustCount ?? "—"} />
          </dl>
        )}

        {game?.game === "SLOTS" && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-3 sm:grid-cols-3">
            <Stat label="Bester Line-Win" value={formatChips(game.bestSpinWin)} />
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
