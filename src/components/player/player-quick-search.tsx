"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { usePlayerSearch } from "@/hooks/use-player-search";
import type { PlayerSummary } from "@/lib/api/types";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { PlayerAvatar } from "@/components/player-avatar";
import { shortenUuid } from "@/components/copy-chip";

/**
 * Always-open, inline player type-ahead for the players landing page. Unlike the
 * popover PlayerSearch, results render directly beneath the input so the search
 * is the page's primary, immediately-usable action. Selecting a player routes to
 * their profile (which records the view for "recently viewed").
 */
export function PlayerQuickSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { results, loading, error } = usePlayerSearch(query);
  const term = query.trim();

  function choose(player: PlayerSummary) {
    const params = new URLSearchParams({ name: player.name });
    router.push(`/players/${player.uuid}?${params.toString()}`);
  }

  return (
    <Command
      shouldFilter={false}
      className="rounded-lg border shadow-sm [&_[cmdk-input-wrapper]]:h-12"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Minecraft-Namen eingeben …"
      />
      {term && (
        <CommandList>
          {loading && (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Suche …
            </div>
          )}
          {!loading && error && (
            <div className="py-6 text-center text-sm text-destructive">
              {error}
            </div>
          )}
          {!loading && !error && results.length === 0 && (
            <CommandEmpty>Keine Spieler gefunden.</CommandEmpty>
          )}
          {!loading && !error && results.length > 0 && (
            <CommandGroup>
              {results.map((player) => (
                <CommandItem
                  key={player.uuid}
                  value={player.uuid}
                  onSelect={() => choose(player)}
                  className="gap-2.5"
                >
                  <PlayerAvatar
                    name={player.name}
                    className="h-6 w-6 rounded"
                  />
                  <span className="truncate">{player.name}</span>
                  <span className="ml-auto truncate font-mono text-xs text-muted-foreground">
                    {shortenUuid(player.uuid)}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      )}
    </Command>
  );
}
