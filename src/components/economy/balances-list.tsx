"use client";

import { Card, CardContent } from "@/components/ui/card";
import { formatAmount } from "@/lib/economy/format";
import type { PlayerBalanceEntry } from "@/lib/api/economy-types";

export interface BalancesListProps {
  balances: PlayerBalanceEntry[];
  emptyLabel?: string;
}

/**
 * Grid of a player's balances, one card per currency. Amount at the currency's
 * precision via formatAmount; symbol falls back to the code when null (FR-001).
 */
export function BalancesList({
  balances,
  emptyLabel = "Dieser Spieler hat keine Guthaben.",
}: BalancesListProps) {
  if (balances.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {balances.map((b) => (
        <Card key={b.currencyCode}>
          <CardContent className="p-4">
            <p className="truncate text-sm text-muted-foreground">
              {b.displayName}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {formatAmount(b.balance, b.decimalPlaces)}
              <span className="ml-1 text-base font-normal text-muted-foreground">
                {b.symbol ?? b.currencyCode}
              </span>
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
