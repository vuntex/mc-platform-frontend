"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatChips, gameLabel } from "@/lib/casino/format";
import type { ServerGameStatsBlock } from "@/lib/api/casino-types";

/**
 * Game popularity: per-game volume (handle), unique players, and play count
 * (FR-008). Ordered by handle desc for a quick "most-played by volume" read —
 * pure display sort, no aggregation.
 */
export function CasinoPopularity({
  perGame,
}: {
  perGame: ServerGameStatsBlock[];
}) {
  const rows = [...perGame].sort((a, b) => b.stats.handle - a.stats.handle);

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Spiel</TableHead>
            <TableHead className="text-right">Volumen (Handle)</TableHead>
            <TableHead className="text-right">Unique Spieler</TableHead>
            <TableHead className="text-right">Plays</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((g) => (
            <TableRow key={g.game}>
              <TableCell className="font-medium">{gameLabel(g.game)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatChips(g.stats.handle)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {g.stats.uniquePlayers}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {g.stats.plays}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
