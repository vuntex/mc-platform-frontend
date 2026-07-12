"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatChips, sinkSource } from "@/lib/casino/format";
import type { ServerStatsBlock } from "@/lib/api/casino-types";

/**
 * Server-wide headline figures: total handle, total payout, and house profit —
 * with house profit also framed as its chip sink/source effect on the economy
 * (FR-005/FR-007). All values come straight from STATS-1; nothing is recomputed.
 */
export function CasinoSummaryCards({ global }: { global: ServerStatsBlock }) {
  const sink = sinkSource(global.houseProfit);
  const SinkIcon =
    sink.direction === "sink"
      ? ArrowUpRight
      : sink.direction === "source"
        ? ArrowDownRight
        : Minus;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Einsatzvolumen (Handle)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-semibold tabular-nums">
            {formatChips(global.handle)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Ausgezahlt
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-semibold tabular-nums">
            {formatChips(global.totalPayout)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Hausgewinn · Chip-Sink/Source
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <p className="text-2xl font-semibold tabular-nums">
            {formatChips(global.houseProfit)}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <SinkIcon className="h-3.5 w-3.5" aria-hidden />
            {sink.label}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
