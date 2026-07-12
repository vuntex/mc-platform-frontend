"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";

import { useAuth } from "@/auth/auth-context";
import { usePlayerSearch } from "@/hooks/use-player-search";
import type { PlayerSummary } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { NAV_ITEMS } from "@/components/app-shell/nav-items";

interface CommandMenuProps {
  className?: string;
  /** Bind the global ⌘K/Ctrl+K shortcut to this instance (only one should). */
  enableShortcut?: boolean;
}

/**
 * Standard shadcn command palette: a search button that opens a centered modal
 * with player search (type-ahead) and quick navigation. ⌘K / Ctrl+K toggles it.
 */
export function CommandMenu({ className, enableShortcut = true }: CommandMenuProps) {
  const router = useRouter();
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { results, loading, error } = usePlayerSearch(query);

  // Flatten parents + their permitted children so nested pages (e.g. Casino under
  // Wirtschaft) are reachable from the palette; a parent appears only if its own
  // permission passes, children are gated independently.
  const visibleNav = NAV_ITEMS.flatMap((i) => {
    const self = !i.permission || can(i.permission) ? [i] : [];
    const children = (i.children ?? []).filter(
      (c) => !c.permission || can(c.permission),
    );
    return [...self, ...children];
  });

  useEffect(() => {
    if (!enableShortcut) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enableShortcut]);

  function run(action: () => void) {
    setOpen(false);
    setQuery("");
    action();
  }

  function choosePlayer(player: PlayerSummary) {
    const params = new URLSearchParams({ name: player.name });
    run(() => router.push(`/players/${player.uuid}?${params.toString()}`));
  }

  const term = query.trim().toLowerCase();
  const navMatches = term
    ? visibleNav.filter((i) => i.label.toLowerCase().includes(term))
    : visibleNav;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Search className="h-4 w-4" aria-hidden />
        <span>Spieler suchen …</span>
        {enableShortcut && (
          <kbd className="ml-auto hidden select-none items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-flex">
            ⌘K
          </kbd>
        )}
      </button>

      <CommandDialog
        shouldFilter={false}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Spieler suchen oder navigieren …"
        />
        <CommandList>
          {navMatches.length > 0 && (
            <CommandGroup heading="Navigation">
              {navMatches.map((item) => {
                const Icon = item.icon;
                return (
                  <CommandItem
                    key={item.href}
                    value={`nav:${item.label}`}
                    onSelect={() => run(() => router.push(item.href))}
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
                    {item.label}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          )}

          <CommandGroup heading="Spieler">
            {!term && (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                Tippe einen Minecraft-Namen …
              </p>
            )}
            {term && loading && (
              <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Suche …
              </div>
            )}
            {term && !loading && error && (
              <p className="px-2 py-3 text-sm text-destructive">{error}</p>
            )}
            {term && !loading && !error && results.length === 0 && (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                Keine Spieler gefunden.
              </p>
            )}
            {!loading &&
              !error &&
              results.map((player) => (
                <CommandItem
                  key={player.uuid}
                  value={`player:${player.uuid}`}
                  onSelect={() => choosePlayer(player)}
                >
                  <span>{player.name}</span>
                  <span className="ml-auto truncate text-xs text-muted-foreground">
                    {player.uuid}
                  </span>
                </CommandItem>
              ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
