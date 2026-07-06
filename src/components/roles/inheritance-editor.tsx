"use client";

import { useMemo, useState } from "react";
import { Check, Info, Loader2, Plus, X } from "lucide-react";

import { describeApiError } from "@/lib/api/errors";
import type { RoleResponse } from "@/lib/api/types";
import { toSwatchHex } from "@/lib/color";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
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

interface InheritanceEditorProps {
  /** All roles (option source + name/colour resolution). */
  roles: RoleResponse[];
  /** The role being edited (excluded from options); undefined while creating. */
  selfId?: number;
  /** Currently inherited parent role ids. */
  inheritedIds: number[];
  /** Add/remove a parent. May be sync (create) or async (live edit). */
  onAdd: (parentId: number) => void | Promise<void>;
  onRemove: (parentId: number) => void | Promise<void>;
  /** Hide all edit controls (no permission.role.edit.inherit) — chips only. */
  readOnly?: boolean;
}

function RoleDot({ color }: { color: string | null }) {
  const hex = toSwatchHex(color);
  return (
    <span
      className="h-2.5 w-2.5 shrink-0 rounded-full border"
      style={hex ? { backgroundColor: hex } : undefined}
      aria-hidden
    />
  );
}

export function InheritanceEditor({
  roles,
  selfId,
  inheritedIds,
  onAdd,
  onRemove,
  readOnly = false,
}: InheritanceEditorProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const byId = useMemo(
    () => new Map(roles.map((r) => [r.id, r])),
    [roles],
  );
  const inheritedSet = useMemo(() => new Set(inheritedIds), [inheritedIds]);
  const defaultRole = useMemo(() => roles.find((r) => r.isDefault), [roles]);

  const inheritedRoles = inheritedIds
    .map((id) => byId.get(id))
    .filter((r): r is RoleResponse => Boolean(r));

  const available = useMemo(
    () => roles.filter((r) => r.id !== selfId && !inheritedSet.has(r.id)),
    [roles, selfId, inheritedSet],
  );

  const defaultMissing =
    defaultRole && defaultRole.id !== selfId && !inheritedSet.has(defaultRole.id);

  async function run(action: () => void | Promise<void>, id: number) {
    setError(null);
    setPending(id);
    try {
      await action();
    } catch (err) {
      setError(describeApiError(err, "Vererbung konnte nicht geändert werden."));
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="text-sm font-medium">Vererbung</p>
        <p className="text-sm text-muted-foreground">
          Diese Rolle erbt die Permissions der ausgewählten Rollen (transitiv).
          Es werden nur Permissions vererbt, keine Anzeige-Eigenschaften.
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Inherited chips */}
      {inheritedRoles.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
          Erbt aktuell keine Rolle.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {inheritedRoles.map((role) => (
            <span
              key={role.id}
              className="inline-flex items-center gap-1.5 rounded-full border bg-muted/50 py-1 pl-2.5 pr-1 text-sm"
            >
              <RoleDot color={role.color} />
              <span className="font-medium">{role.displayName || role.name}</span>
              {role.isDefault && (
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                  Standard
                </Badge>
              )}
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => run(() => onRemove(role.id), role.id)}
                  disabled={pending !== null}
                  aria-label={`${role.displayName || role.name} nicht mehr erben`}
                  className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  {pending === role.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                  ) : (
                    <X className="h-3 w-3" aria-hidden />
                  )}
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {!readOnly && (
      <div className="flex flex-wrap items-center gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={available.length === 0 || pending !== null}
            >
              <Plus aria-hidden />
              Rolle erben
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" align="start">
            <Command>
              <CommandInput placeholder="Rolle suchen …" />
              <CommandList>
                <CommandEmpty>Keine Rolle gefunden.</CommandEmpty>
                <CommandGroup>
                  {available.map((role) => (
                    <CommandItem
                      key={role.id}
                      value={`${role.displayName} ${role.name}`}
                      onSelect={() => {
                        setOpen(false);
                        void run(() => onAdd(role.id), role.id);
                      }}
                    >
                      <RoleDot color={role.color} />
                      <span>{role.displayName || role.name}</span>
                      {role.isDefault && (
                        <Badge
                          variant="secondary"
                          className="ml-auto px-1.5 py-0 text-[10px]"
                        >
                          Standard
                        </Badge>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        {/* Quick hint + action when the default role isn't inherited. */}
        {defaultMissing && (
          <div className="inline-flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-700 dark:text-amber-400">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>Erbt die Standard-Rolle nicht.</span>
            <button
              type="button"
              onClick={() => run(() => onAdd(defaultRole.id), defaultRole.id)}
              disabled={pending !== null}
              className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline"
            >
              {pending === defaultRole.id ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              ) : (
                <Check className="h-3 w-3" aria-hidden />
              )}
              hinzufügen
            </button>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
