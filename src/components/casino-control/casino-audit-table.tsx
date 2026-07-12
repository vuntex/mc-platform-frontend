"use client";

import { RefreshCw } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { formatEpochMs } from "@/lib/casino/format";
import {
  auditActionLabel,
  auditNewValueLabel,
  auditTargetLabel,
} from "@/lib/casino/control-format";
import { resolveDisplayName } from "@/lib/economy/name-cache";
import { AUDIT_MAX_LIMIT, useCasinoAudit } from "@/hooks/use-casino-audit";
import { useResolvedNames } from "@/hooks/use-resolved-names";
import {
  ControlError,
  ControlForbidden,
  ControlSkeleton,
} from "@/components/casino-control/casino-control-states";

/**
 * The toggle / hard-stop history (newest first), behind the separate
 * permission.casino.audit node. Limit-based paging only (no cursor) — "mehr
 * laden" raises the limit up to the backend max. The contract carries only the
 * resulting value per row (no previous value), so the column is "Neuer Wert".
 */
export function CasinoAuditTable() {
  const { entries, status, error, canLoadMore, refreshing, reload, loadMore } =
    useCasinoAudit();

  // Resolve actor UUIDs -> names in the background (one lookup per distinct
  // actor; falls back to a shortened UUID). Called before any early return so
  // the hook order stays stable.
  useResolvedNames(entries.map((e) => e.actor));

  if (status === "forbidden") {
    return (
      <ControlForbidden node="permission.casino.audit" label="die Historie" />
    );
  }
  if (status === "error" && entries.length === 0) {
    return (
      <ControlError message={error ?? "Unbekannter Fehler."} onRetry={() => void reload()} />
    );
  }
  if (status === "loading" && entries.length === 0) {
    return <ControlSkeleton className="h-64 w-full" />;
  }
  if (entries.length === 0) {
    return (
      <p className="py-8 text-sm text-muted-foreground">
        Noch keine Umschaltungen protokolliert.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {entries.length} Einträge · neueste zuerst
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void reload()}
          disabled={refreshing}
          aria-label="Historie aktualisieren"
        >
          <RefreshCw className={refreshing ? "animate-spin" : undefined} aria-hidden />
          Aktualisieren
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Zeitpunkt</TableHead>
              <TableHead>Aktion</TableHead>
              <TableHead>Ziel</TableHead>
              <TableHead>Neuer Wert</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Grund</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((e) => (
              <TableRow key={String(e.id)}>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {formatEpochMs(e.atEpochMs)}
                </TableCell>
                <TableCell className="whitespace-nowrap font-medium">
                  {auditActionLabel(e.action)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {auditTargetLabel(e.target)}
                </TableCell>
                <TableCell>
                  {auditNewValueLabel(e.action, e.newValue)}
                  {e.action === "HARD_STOP" && e.refundedBets != null && (
                    <span className="block text-xs text-muted-foreground">
                      {e.refundedBets} Einsätze erstattet
                    </span>
                  )}
                </TableCell>
                <TableCell
                  className="max-w-[12rem] truncate"
                  title={e.actor}
                >
                  {resolveDisplayName(e.actor)}
                </TableCell>
                <TableCell className="max-w-[16rem] text-sm text-muted-foreground">
                  {e.reason?.trim() ? e.reason : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {canLoadMore && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={loadMore} disabled={refreshing}>
            Mehr laden
          </Button>
        </div>
      )}
      {entries.length >= AUDIT_MAX_LIMIT && (
        <p className="text-center text-xs text-muted-foreground">
          Maximal {AUDIT_MAX_LIMIT} Einträge – das Backend bietet keine weitere
          Blätterung an.
        </p>
      )}
    </div>
  );
}
