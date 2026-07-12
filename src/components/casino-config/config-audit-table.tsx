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
  changeGroupLabel,
  formatBpsPercent,
} from "@/lib/casino/config-format";
import { resolveDisplayName } from "@/lib/economy/name-cache";
import {
  CONFIG_AUDIT_MAX_LIMIT,
  useCasinoConfigAudit,
} from "@/hooks/use-casino-config-audit";
import { useResolvedNames } from "@/hooks/use-resolved-names";
import {
  ControlError,
  ControlForbidden,
  ControlSkeleton,
} from "@/components/casino-control/casino-control-states";

/**
 * The config change history (newest first), behind `permission.casino.config.view`.
 * Limit-based paging only (no cursor). Unlike the kill-switch audit, each row is a
 * single key's old->new change, with the House-Edge non-repudiation fields
 * (`forced`, `computedRtpBps`) shown explicitly.
 */
export function ConfigAuditTable() {
  const { entries, status, error, canLoadMore, refreshing, reload, loadMore } =
    useCasinoConfigAudit();

  // Resolve actor UUIDs -> names (one lookup per distinct actor). Called before
  // any early return so the hook order stays stable.
  useResolvedNames(entries.map((e) => e.actor));

  if (status === "forbidden") {
    return (
      <ControlForbidden
        node="permission.casino.config.view"
        label="die Änderungshistorie"
      />
    );
  }
  if (status === "error" && entries.length === 0) {
    return (
      <ControlError
        message={error ?? "Unbekannter Fehler."}
        onRetry={() => void reload()}
      />
    );
  }
  if (status === "loading" && entries.length === 0) {
    return <ControlSkeleton className="h-64 w-full" />;
  }
  if (entries.length === 0) {
    return (
      <p className="py-8 text-sm text-muted-foreground">
        Noch keine Konfigurationsänderungen protokolliert.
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
          <RefreshCw
            className={refreshing ? "animate-spin" : undefined}
            aria-hidden
          />
          Aktualisieren
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Zeitpunkt</TableHead>
              <TableHead>Bereich</TableHead>
              <TableHead>Schlüssel</TableHead>
              <TableHead>Änderung</TableHead>
              <TableHead>Erzwungen</TableHead>
              <TableHead>Berechneter RTP</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Grund</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((e) => (
              <TableRow key={String(e.id)}>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {formatEpochMs(Date.parse(e.at))}
                </TableCell>
                <TableCell className="whitespace-nowrap font-medium">
                  {changeGroupLabel(e.changeGroup)}
                </TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs">
                  {e.configKey}
                </TableCell>
                <TableCell className="max-w-[16rem] text-sm">
                  <span className="text-muted-foreground line-through">
                    {e.oldValue ?? "—"}
                  </span>{" "}
                  → <span className="font-medium">{e.newValue ?? "—"}</span>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {e.forced ? (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                      erzwungen
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {e.computedRtpBps !== null
                    ? formatBpsPercent(e.computedRtpBps)
                    : "—"}
                </TableCell>
                <TableCell className="max-w-[12rem] truncate" title={e.actor}>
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
          <Button
            variant="outline"
            size="sm"
            onClick={loadMore}
            disabled={refreshing}
          >
            Mehr laden
          </Button>
        </div>
      )}
      {entries.length >= CONFIG_AUDIT_MAX_LIMIT && (
        <p className="text-center text-xs text-muted-foreground">
          Maximal {CONFIG_AUDIT_MAX_LIMIT} Einträge – das Backend bietet keine
          weitere Blätterung an.
        </p>
      )}
    </div>
  );
}
