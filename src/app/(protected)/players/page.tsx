"use client";

import { useRouter } from "next/navigation";
import { Users } from "lucide-react";

import type { PlayerSummary } from "@/lib/api/types";
import { PlayerSearch } from "@/components/permissions/player-search";

export default function PlayersPage() {
  const router = useRouter();

  function openPlayer(player: PlayerSummary) {
    const params = new URLSearchParams({ name: player.name });
    router.push(`/players/${player.uuid}?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Spieler</h1>
        <p className="text-sm text-muted-foreground">
          Suche einen Spieler, um alles zu ihm an einem Ort zu verwalten.
        </p>
      </header>

      <div className="rounded-lg border border-dashed">
        <div className="flex flex-col items-center gap-4 px-4 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
            <Users className="h-6 w-6" aria-hidden />
          </span>
          <div className="space-y-1.5">
            <p className="font-medium">Spieler auswählen</p>
            <p className="mx-auto max-w-sm text-sm text-muted-foreground">
              Tippe einen Minecraft-Namen, um seine Ränge, Permissions und mehr
              zu verwalten.
            </p>
          </div>
          <PlayerSearch selected={null} onSelect={openPlayer} />
        </div>
      </div>
    </div>
  );
}
