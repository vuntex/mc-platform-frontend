"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useNameCache } from "@/hooks/use-name-cache";
import { useCurrencyCache } from "@/hooks/use-currency-cache";
import { resolveDisplayName } from "@/lib/economy/name-cache";
import { resolveCurrency } from "@/lib/economy/currency-cache";
import {
  amountSign,
  EVENT_TYPE_LABELS,
  formatTimestamp,
} from "@/lib/economy/display";
import { formatAmount } from "@/lib/economy/format";
import type { EconomyEventEntry } from "@/lib/api/economy-types";

export interface TransactionTableProps {
  entries: EconomyEventEntry[];
  /** Row click -> open the transaction detail (by transactionId). */
  onRowClick?: (transactionId: string) => void;
  /** Message when there are no entries (empty but intact UI). */
  emptyLabel?: string;
}

/**
 * Newest-first transaction table (reuses the shared ui/table). Shows who, type,
 * signed amount, transfer counterparty (inline from `counterpartyUuid` — no
 * extra call, FR-007), and source. Names resolve via the shared name cache.
 */
export function TransactionTable({
  entries,
  onRowClick,
  emptyLabel = "Keine Transaktionen.",
}: TransactionTableProps) {
  // Subscribe so UUID->name and currency-precision resolutions refresh when the
  // caches learn new entries.
  useNameCache();
  useCurrencyCache();

  if (entries.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {emptyLabel}
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Zeit</TableHead>
          <TableHead>Spieler</TableHead>
          <TableHead>Typ</TableHead>
          <TableHead className="text-right">Betrag</TableHead>
          <TableHead>Gegenseite</TableHead>
          <TableHead>Quelle</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((e) => {
          const sign = amountSign(e.eventType);
          const currency = resolveCurrency(e.currencyCode);
          const clickable = Boolean(onRowClick);
          return (
            <TableRow
              key={e.sequenceNo}
              className={clickable ? "cursor-pointer" : undefined}
              onClick={
                onRowClick ? () => onRowClick(e.transactionId) : undefined
              }
              tabIndex={clickable ? 0 : undefined}
              role={clickable ? "button" : undefined}
              onKeyDown={
                onRowClick
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onRowClick(e.transactionId);
                      }
                    }
                  : undefined
              }
            >
              <TableCell className="whitespace-nowrap text-muted-foreground">
                {formatTimestamp(e.timestampEpochMilli)}
              </TableCell>
              <TableCell className="font-medium">
                {e.playerName ?? resolveDisplayName(e.playerUuid)}
              </TableCell>
              <TableCell>
                <Badge variant="secondary">
                  {EVENT_TYPE_LABELS[e.eventType]}
                </Badge>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {sign}
                {formatAmount(e.amount, currency.decimalPlaces)}
                <span className="ml-1 text-muted-foreground">
                  {currency.symbol ?? e.currencyCode}
                </span>
              </TableCell>
              <TableCell>
                {e.counterpartyUuid ? resolveDisplayName(e.counterpartyUuid) : "—"}
              </TableCell>
              <TableCell className="text-muted-foreground">{e.source}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
