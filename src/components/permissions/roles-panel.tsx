"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, KeyRound, Pencil, Plus, Trash2 } from "lucide-react";

import type { RoleResponse } from "@/lib/api/types";
import { toSwatchHex } from "@/lib/color";
import { useAuth } from "@/auth/auth-context";
import {
  PERMISSION_ROLE_CREATE,
  PERMISSION_ROLE_DELETE,
  PERMISSION_ROLE_EDIT,
} from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DeleteRoleDialog } from "@/components/permissions/delete-role-dialog";

interface RolesPanelProps {
  roles: RoleResponse[];
  onRemoveRole: (id: number) => void;
}

export function RolesPanel({ roles, onRemoveRole }: RolesPanelProps) {
  const { can } = useAuth();
  const canCreate = can(PERMISSION_ROLE_CREATE);
  const canEdit = can(PERMISSION_ROLE_EDIT);
  const canDelete = can(PERMISSION_ROLE_DELETE);
  const showActions = canEdit || canDelete;
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [deleteTarget, setDeleteTarget] = useState<RoleResponse | null>(null);

  const sorted = useMemo(() => {
    const copy = [...roles];
    copy.sort((a, b) =>
      sortDir === "asc" ? a.weight - b.weight : b.weight - a.weight,
    );
    return copy;
  }, [roles, sortDir]);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {roles.length} {roles.length === 1 ? "Rolle" : "Rollen"}
          </p>
          {canCreate && (
            <Button asChild>
              <Link href="/roles/new">
                <Plus aria-hidden />
                Rolle anlegen
              </Link>
            </Button>
          )}
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rolle</TableHead>
                <TableHead>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 font-medium hover:text-foreground"
                    onClick={() =>
                      setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                    }
                  >
                    Weight
                    {sortDir === "asc" ? (
                      <ArrowUp className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </TableHead>
                <TableHead>Flags</TableHead>
                <TableHead>Permissions</TableHead>
                {showActions && (
                  <TableHead className="text-right">Aktionen</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((role) => {
                const swatch = toSwatchHex(role.color);
                return (
                  <TableRow key={role.id}>
                    <TableCell>
                      <Link
                        href={`/roles/${role.id}`}
                        className="flex items-center gap-2 hover:underline"
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border"
                          style={
                            swatch ? { backgroundColor: swatch } : undefined
                          }
                          aria-hidden
                        />
                        <div>
                          <div className="font-medium">
                            {role.displayName || role.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {role.name}
                          </div>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="tabular-nums">{role.weight}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {role.isDefault && (
                          <Badge variant="secondary">Standard</Badge>
                        )}
                        {role.teamRank && <Badge variant="outline">Team</Badge>}
                        <Badge variant={role.active ? "default" : "outline"}>
                          {role.active ? "Aktiv" : "Inaktiv"}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button asChild variant="ghost" size="sm" className="gap-1">
                        <Link href={`/roles/${role.id}`}>
                          <KeyRound className="h-3.5 w-3.5" aria-hidden />
                          {role.permissions.length}
                        </Link>
                      </Button>
                    </TableCell>
                    {showActions && (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {canEdit && (
                            <Button
                              asChild
                              variant="ghost"
                              size="icon"
                              aria-label="Bearbeiten"
                            >
                              <Link href={`/roles/${role.id}`}>
                                <Pencil aria-hidden />
                              </Link>
                            </Button>
                          )}
                          {canDelete &&
                            (role.isDefault ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span tabIndex={0}>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      disabled
                                      aria-label="Löschen (gesperrt)"
                                    >
                                      <Trash2 aria-hidden />
                                    </Button>
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  Standard-Rang kann nicht gelöscht werden
                                </TooltipContent>
                              </Tooltip>
                            ) : (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeleteTarget(role)}
                                aria-label="Löschen"
                              >
                                <Trash2 aria-hidden />
                              </Button>
                            ))}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      <DeleteRoleDialog
        role={deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onDeleted={onRemoveRole}
      />
    </TooltipProvider>
  );
}
