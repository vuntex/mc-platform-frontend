"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, ShieldX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useEconomyHistory } from "@/hooks/use-economy-history";
import { useEconomyStream } from "@/hooks/use-economy-stream";
import { useCurrencyCache } from "@/hooks/use-currency-cache";
import { getServerHistory, type HistoryQuery } from "@/lib/api/economy";
import { knownCurrencyCodes } from "@/lib/economy/currency-cache";
import { streamEventToEntry } from "@/lib/economy/display";
import { TransactionTable } from "@/components/economy/transaction-table";
import { EconomyFilters } from "@/components/economy/economy-filters";
import { TransactionSearch } from "@/components/economy/transaction-search";

const loadServerHistory = (q: HistoryQuery) => getServerHistory(q);

export default function EconomyPage() {
  const router = useRouter();
  const history = useEconomyHistory(loadServerHistory);
  useCurrencyCache(); // refresh currency filter options as metadata is learned

  useEconomyStream({
    enabled: history.status !== "forbidden",
    onEvent: (frame) => history.prependLive(streamEventToEntry(frame)),
  });

  const currencies = useMemo(() => knownCurrencyCodes(), []);

  const openTransaction = (transactionId: string) =>
    router.push(`/economy/transactions/${transactionId}`);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Wirtschaft</h1>
        <p className="text-sm text-muted-foreground">
          Serverweite Transaktionen – neueste zuerst, live aktualisiert.
        </p>
      </header>

      {history.status === "forbidden" ? (
        <Alert>
          <ShieldX className="h-4 w-4" />
          <AlertTitle>Keine Berechtigung</AlertTitle>
          <AlertDescription>
            Dir fehlt die Berechtigung <code>permission.economy.read</code>, um
            die serverweite Wirtschaft zu sehen.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <EconomyFilters
              value={history.filters}
              onChange={history.setFilters}
              currencies={currencies}
            />
            <TransactionSearch onOpen={openTransaction} />
          </div>

          {history.status === "loading" && (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Wird geladen …
            </div>
          )}

          {history.status === "error" && (
            <Alert variant="destructive">
              <AlertTitle>Fehler beim Laden</AlertTitle>
              <AlertDescription className="flex flex-col items-start gap-3">
                <span>{history.error}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void history.reload()}
                >
                  <RefreshCw aria-hidden />
                  Erneut versuchen
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {history.status === "ready" && (
            <>
              <TransactionTable
                entries={history.entries}
                onRowClick={openTransaction}
                emptyLabel="Noch keine Transaktionen."
              />
              {history.hasMore && (
                <div className="flex justify-center">
                  <Button
                    variant="outline"
                    onClick={() => void history.loadMore()}
                    disabled={history.loadingMore}
                  >
                    {history.loadingMore ? "Lädt …" : "Mehr laden"}
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
