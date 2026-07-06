"use client";

import { useState } from "react";
import { Check, ChevronRight, Loader2, Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PermissionCatalogResponse } from "@/lib/api/types";

export interface PermissionCatalogViewProps {
  catalog: PermissionCatalogResponse;
  /** Case-insensitive filter across group titles, keys and descriptions. */
  query?: string;
  /** Keys already on the target role — rendered active/removable. */
  active?: readonly string[];
  /** Enables per-permission "Hinzufügen" buttons. */
  onAdd?: (permission: string) => void;
  /** Enables "Entfernen" on active permissions. */
  onRemove?: (permission: string) => void;
  /** Whether the acting user may add a given permission (delegate gate). */
  canAdd?: (permission: string) => boolean;
  /** Disable all buttons while a mutation is in flight. */
  busy?: boolean;
  /** Key currently being mutated (row spinner). */
  pending?: string | null;
  /** Auto-open groups that contain an active permission (default true). */
  autoOpenActive?: boolean;
}

/**
 * Grouped web-permission catalog rendered as collapsible accordions (one per
 * group). Read-only by default; pass `onAdd`/`onRemove` to manage a role's
 * permissions inline (active entries show "Entfernen", others "Hinzufügen",
 * delegate-gated via `canAdd`). Groups containing active permissions start open;
 * an active search force-opens every matching group. Purely presentational.
 */
export function PermissionCatalogView({
  catalog,
  query = "",
  active,
  onAdd,
  onRemove,
  canAdd,
  busy,
  pending,
  autoOpenActive = true,
}: PermissionCatalogViewProps) {
  const q = query.trim().toLowerCase();
  const activeSet = new Set(active ?? []);
  const interactive = Boolean(onAdd || onRemove);

  // Default-open groups that already contain an active permission.
  const [openKeys, setOpenKeys] = useState<Set<string>>(() => {
    const open = new Set<string>();
    if (autoOpenActive && active && active.length > 0) {
      for (const group of catalog.groups) {
        if (group.permissions.some((p) => activeSet.has(p.key))) open.add(group.key);
      }
    }
    return open;
  });

  const toggle = (key: string) =>
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const groups = catalog.groups
    .map((group) => {
      const groupMatches =
        !q ||
        group.displayName.toLowerCase().includes(q) ||
        group.description.toLowerCase().includes(q);
      const permissions =
        !q || groupMatches
          ? group.permissions
          : group.permissions.filter(
              (p) =>
                p.key.toLowerCase().includes(q) ||
                p.description.toLowerCase().includes(q),
            );
      return { ...group, permissions };
    })
    .filter((group) => group.permissions.length > 0);

  if (groups.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Keine Permissions gefunden{q ? ` für „${query.trim()}"` : ""}.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {groups.map((group) => {
        const open = q !== "" || openKeys.has(group.key);
        const activeCount = group.permissions.filter((p) =>
          activeSet.has(p.key),
        ).length;
        return (
          <div key={group.key} className="rounded-md border">
            <button
              type="button"
              onClick={() => toggle(group.key)}
              aria-expanded={open}
              className="flex w-full items-center gap-2 px-3 py-3 text-left"
            >
              <ChevronRight
                className={cn(
                  "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                  open && "rotate-90",
                )}
                aria-hidden
              />
              <span className="font-semibold">{group.displayName}</span>
              {interactive && activeCount > 0 && (
                <Badge variant="default" className="shrink-0">
                  {activeCount} aktiv
                </Badge>
              )}
              <Badge variant="secondary" className="ml-auto shrink-0">
                {group.permissions.length}
              </Badge>
            </button>

            {open && (
              <div className="border-t px-3 pb-2">
                {group.description && (
                  <p className="py-2 text-sm text-muted-foreground">
                    {group.description}
                  </p>
                )}
                <ul className="divide-y">
                  {group.permissions.map((entry) => {
                    const isActive = activeSet.has(entry.key);
                    const addable = canAdd ? canAdd(entry.key) : true;
                    const isPending = pending === entry.key;
                    return (
                      <li
                        key={entry.key}
                        className="flex items-start justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <code className="break-all text-sm">{entry.key}</code>
                          {entry.description && (
                            <p className="mt-0.5 text-sm text-muted-foreground">
                              {entry.description}
                            </p>
                          )}
                        </div>

                        {interactive &&
                          (isActive ? (
                            onRemove ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="shrink-0"
                                disabled={busy}
                                onClick={() => onRemove(entry.key)}
                                aria-label={`${entry.key} entfernen`}
                              >
                                {isPending ? (
                                  <Loader2 className="animate-spin" aria-hidden />
                                ) : (
                                  <Trash2 aria-hidden />
                                )}
                                Entfernen
                              </Button>
                            ) : (
                              <Badge variant="secondary" className="shrink-0 gap-1">
                                <Check className="h-3 w-3" aria-hidden />
                                aktiv
                              </Badge>
                            )
                          ) : (
                            onAdd && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="shrink-0"
                                disabled={busy || !addable}
                                title={
                                  addable
                                    ? undefined
                                    : "Du hältst diese Permission nicht selbst — der Server würde die Vergabe ablehnen."
                                }
                                onClick={() => onAdd(entry.key)}
                                aria-label={`${entry.key} hinzufügen`}
                              >
                                {isPending ? (
                                  <Loader2 className="animate-spin" aria-hidden />
                                ) : (
                                  <Plus aria-hidden />
                                )}
                                Hinzufügen
                              </Button>
                            )
                          ))}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
