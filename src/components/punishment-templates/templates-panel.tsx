"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import type { PunishmentTemplateAdminResponse } from "@/lib/api/types";
import { useAuth } from "@/auth/auth-context";
import {
  PERMISSION_TEMPLATE_CREATE,
  PERMISSION_TEMPLATE_DELETE,
  PERMISSION_TEMPLATE_EDIT,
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
  LEVEL_OPTIONS,
  formatDuration,
  levelBadgeClass,
  levelLabel,
  typeLabel,
} from "@/components/punishment-templates/template-form";
import { DeleteTemplateDialog } from "@/components/punishment-templates/delete-template-dialog";

interface TemplatesPanelProps {
  templates: PunishmentTemplateAdminResponse[];
  /** Refresh the list after a soft-delete (the row becomes inactive, not gone). */
  onReload: () => void;
}

function levelRank(level: string): number {
  const idx = LEVEL_OPTIONS.findIndex((o) => o.value === level);
  return idx === -1 ? 99 : idx;
}

function href(id: string): string {
  return `/punishments/templates/${encodeURIComponent(id)}`;
}

/** Duration column: WARN → "—"; a permanent MUTE/BAN → "permanent"; else the span. */
function durationLabel(template: PunishmentTemplateAdminResponse): string {
  if (template.type === "WARN") return "—";
  return template.durationMillis > 0 ? formatDuration(template.durationMillis) : "permanent";
}

export function TemplatesPanel({ templates, onReload }: TemplatesPanelProps) {
  const { can } = useAuth();
  const canCreate = can(PERMISSION_TEMPLATE_CREATE);
  const canEdit = can(PERMISSION_TEMPLATE_EDIT);
  const canDelete = can(PERMISSION_TEMPLATE_DELETE);
  const showActions = canEdit || canDelete;
  const [deleteTarget, setDeleteTarget] =
    useState<PunishmentTemplateAdminResponse | null>(null);

  // Active first, then by severity (LOW→HIGH), then name.
  const sorted = useMemo(() => {
    const copy = [...templates];
    copy.sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1;
      const byLevel = levelRank(a.level) - levelRank(b.level);
      return byLevel !== 0 ? byLevel : a.name.localeCompare(b.name);
    });
    return copy;
  }, [templates]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {templates.length} {templates.length === 1 ? "Vorlage" : "Vorlagen"}
        </p>
        {canCreate && (
          <Button asChild>
            <Link href="/punishments/templates/new">
              <Plus aria-hidden />
              Vorlage anlegen
            </Link>
          </Button>
        )}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vorlage</TableHead>
              <TableHead>Stufe</TableHead>
              <TableHead>Dauer</TableHead>
              <TableHead>Status</TableHead>
              {showActions && <TableHead className="text-right">Aktionen</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((template) => (
              <TableRow key={template.id} className={template.active ? undefined : "opacity-60"}>
                <TableCell>
                  <Link href={href(template.id)} className="hover:underline">
                    <div className="font-medium">{template.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {typeLabel(template.type)}
                    </div>
                  </Link>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={levelBadgeClass(template.level)}>
                    {levelLabel(template.level)}
                  </Badge>
                </TableCell>
                <TableCell className="tabular-nums">{durationLabel(template)}</TableCell>
                <TableCell>
                  <Badge variant={template.active ? "default" : "outline"}>
                    {template.active ? "Aktiv" : "Inaktiv"}
                  </Badge>
                </TableCell>
                {showActions && (
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {canEdit && (
                        <Button asChild variant="ghost" size="icon" aria-label="Bearbeiten">
                          <Link href={href(template.id)}>
                            <Pencil aria-hidden />
                          </Link>
                        </Button>
                      )}
                      {canDelete && template.active && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(template)}
                          aria-label="Deaktivieren"
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <DeleteTemplateDialog
        template={deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onDeleted={onReload}
      />
    </div>
  );
}
