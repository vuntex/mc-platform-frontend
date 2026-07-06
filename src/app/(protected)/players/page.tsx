"use client";

import Link from "next/link";
import { ArrowRight, Clock, User, X } from "lucide-react";

import { useAuth } from "@/auth/auth-context";
import { useRecentPlayers } from "@/hooks/use-recent-players";
import { forgetPlayer } from "@/lib/recent-players";
import { playerHref } from "@/lib/player-route";
import { toSwatchHex } from "@/lib/color";
import { Card, CardContent } from "@/components/ui/card";
import { PlayerAvatar } from "@/components/player-avatar";
import { PlayerQuickSearch } from "@/components/player/player-quick-search";
import { ServerStats } from "@/components/player/server-stats";
import { ActivePlayers } from "@/components/player/active-players";

/** A prominent shortcut card to the signed-in admin's own player profile. */
function OwnProfileCard() {
  const { me } = useAuth();
  if (!me?.uuid) return null;

  const roleColor = toSwatchHex(me.primaryRole?.color);

  return (
    <Link
      href={playerHref(me.uuid, me.name)}
      className="group block shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-80"
    >
      <Card className="transition-colors group-hover:border-brand/40">
        <CardContent className="flex items-center gap-3 p-4">
          <PlayerAvatar name={me.name} className="h-11 w-11 rounded-md" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <User className="h-3.5 w-3.5" aria-hidden />
              Dein Profil
            </p>
            <p className="truncate font-medium">{me.name ?? "Du"}</p>
            {me.primaryRole && (
              <span
                className="truncate text-xs font-medium"
                style={roleColor ? { color: roleColor } : undefined}
              >
                {me.primaryRole.displayName}
              </span>
            )}
          </div>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
            aria-hidden
          />
        </CardContent>
      </Card>
    </Link>
  );
}

/** Recently viewed players (localStorage), newest first. Hidden when empty. */
function RecentPlayers() {
  const recent = useRecentPlayers();
  if (recent.length === 0) return null;

  return (
    <section className="space-y-2.5">
      <h2 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Clock className="h-4 w-4" aria-hidden />
        Zuletzt angesehen
      </h2>
      <ul className="flex flex-wrap gap-2">
        {recent.map((player) => (
          <li key={player.uuid} className="group/chip relative">
            <Link
              href={playerHref(player.uuid, player.name)}
              className="flex items-center gap-2 rounded-full border bg-background py-1 pl-1 pr-3 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PlayerAvatar name={player.name} className="h-6 w-6 rounded-full" />
              <span className="max-w-[10rem] truncate font-medium">
                {player.name}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => forgetPlayer(player.uuid)}
              aria-label={`${player.name} aus dem Verlauf entfernen`}
              className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border bg-background text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/chip:opacity-100"
            >
              <X className="h-2.5 w-2.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function PlayersPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Spieler</h1>
        <p className="text-sm text-muted-foreground">
          Suche einen Spieler, um alles zu ihm an einem Ort zu verwalten.
        </p>
      </header>

      <ServerStats />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <PlayerQuickSearch />
        </div>
        <OwnProfileCard />
      </div>

      <ActivePlayers />

      <RecentPlayers />
    </div>
  );
}
