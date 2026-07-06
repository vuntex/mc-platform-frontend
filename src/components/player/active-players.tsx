"use client";

import Link from "next/link";
import { Activity } from "lucide-react";

import { useActivePlayers } from "@/hooks/use-active-players";
import { playerHref } from "@/lib/player-route";
import { formatLastSeen } from "@/lib/last-seen";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { PlayerAvatar } from "@/components/player-avatar";

/**
 * Recently-active players on the server (online first, then last seen). Distinct
 * from the localStorage "recently viewed" list. Hidden when forbidden, on error,
 * or when empty — it's a supplementary enhancement, not a required surface.
 */
export function ActivePlayers() {
  const { players, status } = useActivePlayers();

  if (status === "forbidden" || status === "error") return null;

  return (
    <section className="space-y-2.5">
      <h2 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Activity className="h-4 w-4" aria-hidden />
        Aktiv auf dem Server
      </h2>

      {status === "loading" && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[60px] animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}

      {status === "ready" && players.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Gerade ist niemand aktiv.
        </p>
      )}

      {status === "ready" && players.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((player) => (
            <li key={player.uuid}>
              <Link
                href={playerHref(player.uuid, player.name)}
                className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="transition-colors group-hover:border-brand/40">
                  <CardContent className="flex items-center gap-3 p-3">
                    <PlayerAvatar
                      name={player.name}
                      className="h-9 w-9 rounded-md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{player.name}</p>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            player.online
                              ? "bg-emerald-500"
                              : "bg-muted-foreground/40",
                          )}
                          aria-hidden
                        />
                        {player.online
                          ? "Online"
                          : formatLastSeen(player.lastSeenEpochMilli)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
