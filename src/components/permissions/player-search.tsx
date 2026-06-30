"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";

import { usePlayerSearch } from "@/hooks/use-player-search";
import type { PlayerSummary } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface PlayerSearchProps {
  selected: PlayerSummary | null;
  onSelect: (player: PlayerSummary) => void;
}

export function PlayerSearch({ selected, onSelect }: PlayerSearchProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { results, loading, error } = usePlayerSearch(query);

  function choose(player: PlayerSummary) {
    onSelect(player);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between sm:w-80"
        >
          {selected ? selected.name : "Spieler suchen …"}
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Minecraft-Name eingeben …"
          />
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
            {!loading && !error && query.trim() && results.length === 0 && (
              <CommandEmpty>Keine Spieler gefunden.</CommandEmpty>
            )}
            {!loading && !error && results.length > 0 && (
              <CommandGroup>
                {results.map((player) => (
                  <CommandItem
                    key={player.uuid}
                    value={player.uuid}
                    onSelect={() => choose(player)}
                  >
                    <Check
                      className={cn(
                        "h-4 w-4",
                        selected?.uuid === player.uuid
                          ? "opacity-100"
                          : "opacity-0",
                      )}
                    />
                    <span>{player.name}</span>
                    <span className="ml-auto truncate text-xs text-muted-foreground">
                      {player.uuid}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
