"use client";

import { ArrowRight } from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { resolveDisplayName } from "@/lib/economy/name-cache";
import {
  amountSign,
  EVENT_TYPE_LABELS,
  formatMetadata,
  formatTimestamp,
} from "@/lib/economy/display";
import { formatAmount } from "@/lib/economy/format";
import type { TransactionDetailResponse } from "@/lib/api/economy-types";

export interface TransactionDetailProps {
  tx: TransactionDetailResponse;
}

/**
 * Transaction detail: header (who/when/currency/amount/source) plus one leg
 * (SINGLE) or two legs (TRANSFER). Renders cleanly even if a transfer arrives
 * with a single leg (data inconsistency) — no crash (FR-011/012).
 */
export function TransactionDetail({ tx }: TransactionDetailProps) {
  const symbol = tx.symbol ?? tx.currencyCode;
  const metadata = formatMetadata(tx.metadata);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-xl">
            {formatAmount(tx.amount, tx.decimalPlaces)}{" "}
            <span className="text-base font-normal text-muted-foreground">
              {symbol}
            </span>
          </CardTitle>
          <Badge variant={tx.kind === "TRANSFER" ? "default" : "secondary"}>
            {tx.kind === "TRANSFER" ? "Überweisung" : "Einzelbuchung"}
          </Badge>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <Detail label="Währung" value={`${tx.displayName} (${tx.currencyCode})`} />
          <Detail label="Zeitpunkt" value={formatTimestamp(tx.timestampEpochMilli)} />
          <Detail label="Quelle" value={tx.source} />
          <Detail label="Transaktions-ID" value={tx.transactionId} mono />
          {tx.correlationId && (
            <Detail label="Correlation-ID" value={tx.correlationId} mono />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        {tx.legs.map((leg, i) => {
          const sign = amountSign(leg.eventType);
          return (
            <Card key={`${leg.playerUuid}-${leg.eventType}-${i}`}>
              <CardContent className="space-y-1 p-4">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    {EVENT_TYPE_LABELS[leg.eventType]}
                  </Badge>
                  {leg.eventType === "TRANSFER_OUT" && (
                    <ArrowRight
                      className="h-3.5 w-3.5 text-muted-foreground"
                      aria-hidden
                    />
                  )}
                </div>
                <p className="text-lg font-semibold">
                  {leg.playerName ?? resolveDisplayName(leg.playerUuid)}
                </p>
                <p className="text-sm tabular-nums text-muted-foreground">
                  {sign}
                  {formatAmount(tx.amount, tx.decimalPlaces)} {symbol} · Kontostand{" "}
                  {formatAmount(leg.balanceAfter, tx.decimalPlaces)} {symbol}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {metadata && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Metadaten
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded bg-muted p-3 text-xs">
              {metadata}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span className="text-muted-foreground">{label}</span>
      <span className={mono ? "break-all font-mono text-xs" : undefined}>
        {value}
      </span>
    </div>
  );
}
