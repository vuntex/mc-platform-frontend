"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, ShieldX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePlayerBalances } from "@/hooks/use-player-balances";
import { useEconomyHistory } from "@/hooks/use-economy-history";
import { useEconomyStream } from "@/hooks/use-economy-stream";
import { getPlayerHistory, type HistoryQuery } from "@/lib/api/economy";
import { streamEventToEntry } from "@/lib/economy/display";
import { BalancesList } from "@/components/economy/balances-list";
import { TransactionTable } from "@/components/economy/transaction-table";
import { EconomyFilters } from "@/components/economy/economy-filters";

function Loading() {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      Wird geladen …
    </div>
  );
}

function ErrorBox({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Fehler beim Laden</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        <span>{message}</span>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw aria-hidden />
          Erneut versuchen
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function NoPermission() {
  return (
    <Alert>
      <ShieldX className="h-4 w-4" />
      <AlertTitle>Keine Berechtigung</AlertTitle>
      <AlertDescription>
        Dir fehlt die Berechtigung <code>permission.economy.read</code>, um die
        Wirtschaftsdaten dieses Spielers zu sehen.
      </AlertDescription>
    </Alert>
  );
}

/**
 * Player Economy tab: balances + paginated/filterable history, updating live.
 * One SSE stream (?player=uuid) feeds both the balances merge and an optimistic
 * history prepend, without moving the keyset cursor (FR-004/017).
 */
export function PlayerEconomyTab({ uuid }: { uuid: string }) {
  const router = useRouter();
  const balances = usePlayerBalances(uuid);
  const load = useMemo(
    () => (q: HistoryQuery) => getPlayerHistory(uuid, q),
    [uuid],
  );
  const history = useEconomyHistory(load);

  const noPermission =
    balances.status === "forbidden" || history.status === "forbidden";

  useEconomyStream({
    player: uuid,
    enabled: !noPermission,
    onEvent: (frame) => {
      balances.applyFrame(frame);
      history.prependLive(streamEventToEntry(frame));
    },
  });

  const currencies = useMemo(
    () => balances.balances.map((b) => b.currencyCode),
    [balances.balances],
  );

  if (noPermission) return <NoPermission />;

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">Guthaben</h3>
        {balances.status === "loading" && <Loading />}
        {balances.status === "error" && (
          <ErrorBox message={balances.error} onRetry={() => void balances.reload()} />
        )}
        {balances.status === "ready" && <BalancesList balances={balances.balances} />}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-sm font-medium text-muted-foreground">Verlauf</h3>
          <EconomyFilters
            value={history.filters}
            onChange={history.setFilters}
            fields={{ currency: true, type: true }}
            currencies={currencies}
          />
        </div>
        {history.status === "loading" && <Loading />}
        {history.status === "error" && (
          <ErrorBox message={history.error} onRetry={() => void history.reload()} />
        )}
        {history.status === "ready" && (
          <>
            <TransactionTable
              entries={history.entries}
              onRowClick={(transactionId) =>
                router.push(`/economy/transactions/${transactionId}`)
              }
              emptyLabel="Keine Transaktionen für diesen Spieler."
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
      </section>
    </div>
  );
}
