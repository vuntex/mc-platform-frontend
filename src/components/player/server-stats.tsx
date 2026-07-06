"use client";

import { usePlayerStats } from "@/hooks/use-player-stats";
import { Card, CardContent } from "@/components/ui/card";

const numberFormatter = new Intl.NumberFormat("de-DE");

interface StatDef {
  key: "totalPlayers" | "onlineNow" | "newThisWeek";
  label: string;
}

const STATS: StatDef[] = [
  { key: "totalPlayers", label: "Spieler gesamt" },
  { key: "onlineNow", label: "Jetzt online" },
  { key: "newThisWeek", label: "Neu diese Woche" },
];

/**
 * Top-level player counters. A supplementary enhancement: hidden entirely when
 * forbidden or on error, and shown as skeletons while loading so the layout
 * stays stable.
 */
export function ServerStats() {
  const { stats, status } = usePlayerStats();

  if (status === "forbidden" || status === "error") return null;

  return (
    <dl className="grid grid-cols-3 gap-3">
      {STATS.map((stat) => (
        <Card key={stat.key}>
          <CardContent className="p-4">
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            {status === "ready" && stats ? (
              <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
                {numberFormatter.format(stats[stat.key])}
              </dd>
            ) : (
              <dd className="mt-1.5 h-7 w-16 animate-pulse rounded bg-muted" />
            )}
          </CardContent>
        </Card>
      ))}
    </dl>
  );
}
