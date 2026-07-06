"use client";

import { useCallback, useEffect, useState } from "react";

import { getTransaction } from "@/lib/api/economy";
import { describeApiError, getStatus, isForbidden } from "@/lib/api/errors";
import { rememberCurrency } from "@/lib/economy/currency-cache";
import { rememberNames } from "@/lib/economy/name-cache";
import type { TransactionDetailResponse } from "@/lib/api/economy-types";

export type TransactionStatus =
  | "loading"
  | "ready"
  | "forbidden"
  | "notfound"
  | "error";

export interface UseTransactionResult {
  transaction: TransactionDetailResponse | null;
  status: TransactionStatus;
  error: string | null;
  reload: () => Promise<void>;
}

/** Map a failed transaction fetch to a terminal status (pure; unit-tested). */
export function classifyTransactionError(
  err: unknown,
): "notfound" | "forbidden" | "error" {
  if (getStatus(err) === 404) return "notfound";
  if (isForbidden(err)) return "forbidden";
  return "error";
}

/**
 * Loads a single transaction by id. Unknown id -> `notfound` (a clean state, not
 * an error, FR-013); 403 -> `forbidden`. Seeds the currency + name caches from
 * the response so amounts/names render consistently elsewhere.
 */
export function useTransaction(transactionId: string): UseTransactionResult {
  const [transaction, setTransaction] =
    useState<TransactionDetailResponse | null>(null);
  const [status, setStatus] = useState<TransactionStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const tx = await getTransaction(transactionId);
      rememberCurrency({
        currencyCode: tx.currencyCode,
        displayName: tx.displayName,
        symbol: tx.symbol,
        decimalPlaces: tx.decimalPlaces,
      });
      rememberNames(
        tx.legs.map((l) => ({
          playerUuid: l.playerUuid,
          playerName: l.playerName,
        })),
      );
      setTransaction(tx);
      setStatus("ready");
    } catch (err) {
      const outcome = classifyTransactionError(err);
      if (outcome === "error") {
        setError(
          describeApiError(err, "Die Transaktion konnte nicht geladen werden."),
        );
      }
      setStatus(outcome);
    }
  }, [transactionId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { transaction, status, error, reload };
}
