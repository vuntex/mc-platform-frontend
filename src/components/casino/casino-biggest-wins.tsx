"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatChips, formatMultiplier, gameLabel } from "@/lib/casino/format";
import type { ServerGameStatsBlock } from "@/lib/api/casino-types";

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-base font-semibold tabular-nums">{value}</span>
    </div>
  );
}

/**
 * Standout win aggregates the server contract provides per game: best spin win
 * (Slots) and highest cashout multiplier (Crash) (FR-009). One card per game so
 * the layout grows in rows/grid rather than ever more sparse columns, and each
 * game shows only the metric(s) that apply to it. Deliberately NOT player-
 * attributed — the server contract exposes no player for these aggregates.
 */
export function CasinoBiggestWins({
  perGame,
}: {
  perGame: ServerGameStatsBlock[];
}) {
  if (perGame.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Noch keine Gewinne erfasst.</p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {perGame.map((g) => {
        const hasWin = g.bestSpinWin !== null || g.highestCashoutMult !== null;
        return (
          <Card key={g.game}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                {gameLabel(g.game)}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {g.bestSpinWin !== null && (
                <MetricRow
                  label="Bester Line-Win"
                  value={formatChips(g.bestSpinWin)}
                />
              )}
              {g.highestCashoutMult !== null && (
                <MetricRow
                  label="Höchster Cashout"
                  value={formatMultiplier(g.highestCashoutMult)}
                />
              )}
              {!hasWin && (
                <p className="text-sm text-muted-foreground">
                  Noch keine Gewinne erfasst.
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
