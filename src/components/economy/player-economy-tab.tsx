"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, RefreshCw, ShieldX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAuth } from "@/auth/auth-context";
import { PERMISSION_ECONOMY_ADJUST } from "@/lib/config";
import { usePlayerBalances } from "@/hooks/use-player-balances";
import { useEconomyHistory } from "@/hooks/use-economy-history";
import { useEconomyStream } from "@/hooks/use-economy-stream";
import { getPlayerHistory, type HistoryQuery } from "@/lib/api/economy";
import { streamEventToEntry } from "@/lib/economy/display";
import { formatChips } from "@/lib/casino/format";
import {
  CHIPS_CURRENCY_CODE,
  directionLabel,
} from "@/lib/economy/adjustment";
import type { AdjustChipsResponse } from "@/lib/api/economy-types";
import { BalancesList } from "@/components/economy/balances-list";
import { ChipAdjustmentDialog } from "@/components/economy/chip-adjustment-dialog";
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
export function PlayerEconomyTab({
  uuid,
  playerName,
}: {
  uuid: string;
  playerName?: string;
}) {
  const router = useRouter();
  const { can } = useAuth();
  const balances = usePlayerBalances(uuid);
  const load = useMemo(
    () => (q: HistoryQuery) => getPlayerHistory(uuid, q),
    [uuid],
  );
  const history = useEconomyHistory(load);

  // Success feedback for the last manual adjustment — persisted on the tab so it
  // survives the dialog closing. A balance change must never be reported
  // ambiguously; submit errors stay inside the dialog for an in-context retry.
  const [adjustFeedback, setAdjustFeedback] = useState<string | null>(null);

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

  // Visibility gate only — the backend enforces aud:"staff" + the node (403).
  const canAdjust = can(PERMISSION_ECONOMY_ADJUST);
  const chipsBalance =
    balances.balances.find((b) => b.currencyCode === CHIPS_CURRENCY_CODE)
      ?.balance ?? 0;

  const onAdjusted = (result: AdjustChipsResponse) => {
    setAdjustFeedback(
      `${directionLabel(result.direction)} von ${formatChips(result.amount)} Chips ${
        result.direction === "CREDIT" ? "gutgeschrieben" : "abgezogen"
      }.${result.replayed ? " (Bereits gebucht – kein Zweiteffekt.)" : ""} Neues Guthaben: ${formatChips(result.balance)} Chips.`,
    );
    // Reflect the fresh authoritative balance instantly, then reload the history
    // so the ADMIN:adjustment entry (with reason + actor) shows up right away.
    balances.setCurrencyBalance(result.currency, result.balance);
    void history.reload();
  };

  if (noPermission) return <NoPermission />;

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-medium text-muted-foreground">Guthaben</h3>
          {canAdjust && balances.status === "ready" && (
            <ChipAdjustmentDialog
              player={{ uuid, name: playerName ?? uuid }}
              currentBalance={chipsBalance}
              onSuccess={onAdjusted}
            />
          )}
        </div>
        {adjustFeedback && (
          <Alert variant="success" aria-live="polite">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Anpassung gebucht</AlertTitle>
            <AlertDescription>{adjustFeedback}</AlertDescription>
          </Alert>
        )}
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
