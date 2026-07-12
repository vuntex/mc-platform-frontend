"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getPlayerBalances } from "@/lib/api/economy";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import { rememberCurrencies } from "@/lib/economy/currency-cache";
import type {
  BalanceStreamEvent,
  PlayerBalanceEntry,
} from "@/lib/api/economy-types";

export type BalancesStatus = "loading" | "ready" | "forbidden" | "error";

export interface UsePlayerBalancesResult {
  balances: PlayerBalanceEntry[];
  status: BalancesStatus;
  error: string | null;
  reload: () => Promise<void>;
  /** Merge a live frame (staleness-gated per currency). Wired by the tab's stream. */
  applyFrame: (frame: BalanceStreamEvent) => void;
  /**
   * Set a currency's balance from an authoritative write response (e.g. a chip
   * adjustment) — reflects the new balance instantly, without a load spinner.
   * Not version-gated: the caller already has the fresh figure; any later SSE
   * frame reconciles harmlessly.
   */
  setCurrencyBalance: (currencyCode: string, balance: number) => void;
}

/**
 * Loads a player's balances and exposes a staleness-gated live merge. The SSE
 * subscription itself is owned by the tab (one stream feeds both balances and
 * history); this hook just applies frames for its player, keyed per currency.
 */
export function usePlayerBalances(uuid: string): UsePlayerBalancesResult {
  const [map, setMap] = useState<Record<string, PlayerBalanceEntry>>({});
  const [status, setStatus] = useState<BalancesStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const versions = useRef<Map<string, number>>(new Map());

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const res = await getPlayerBalances(uuid);
      rememberCurrencies(
        res.balances.map((b) => ({
          currencyCode: b.currencyCode,
          displayName: b.displayName,
          symbol: b.symbol,
          decimalPlaces: b.decimalPlaces,
        })),
      );
      const next: Record<string, PlayerBalanceEntry> = {};
      for (const b of res.balances) next[b.currencyCode] = b;
      setMap(next);
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(err, "Die Guthaben konnten nicht geladen werden."),
        );
        setStatus("error");
      }
    }
  }, [uuid]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const applyFrame = useCallback(
    (frame: BalanceStreamEvent) => {
      if (frame.playerUuid !== uuid) return;
      const last = versions.current.get(frame.currencyCode);
      if (last !== undefined && frame.version <= last) return; // stale
      versions.current.set(frame.currencyCode, frame.version);
      setMap((prev) => {
        const existing = prev[frame.currencyCode];
        const entry: PlayerBalanceEntry = existing
          ? { ...existing, balance: frame.balance }
          : {
              currencyCode: frame.currencyCode,
              displayName: frame.currencyCode,
              symbol: null,
              decimalPlaces: 0,
              balance: frame.balance,
            };
        return { ...prev, [frame.currencyCode]: entry };
      });
    },
    [uuid],
  );

  const setCurrencyBalance = useCallback(
    (currencyCode: string, balance: number) => {
      setMap((prev) => {
        const existing = prev[currencyCode];
        const entry: PlayerBalanceEntry = existing
          ? { ...existing, balance }
          : {
              currencyCode,
              displayName: currencyCode,
              symbol: null,
              decimalPlaces: 0,
              balance,
            };
        return { ...prev, [currencyCode]: entry };
      });
    },
    [],
  );

  const balances = useMemo(
    () =>
      Object.values(map).sort((a, b) =>
        a.displayName.localeCompare(b.displayName),
      ),
    [map],
  );

  return { balances, status, error, reload, applyFrame, setCurrencyBalance };
}
