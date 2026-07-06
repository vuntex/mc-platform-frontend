"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { HistoryQuery } from "@/lib/api/economy";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import { rememberNames } from "@/lib/economy/name-cache";
import type {
  EconomyEventEntry,
  EconomyEventType,
  EconomyHistoryResponse,
} from "@/lib/api/economy-types";

/** Default keyset page size (matches the backend default and the spec). */
export const DEFAULT_PAGE_SIZE = 50;

export type HistoryStatus = "loading" | "ready" | "forbidden" | "error";

export interface HistoryFilters {
  currency?: string;
  type?: EconomyEventType;
  /** Server feed only; ignored by the player-history loader. */
  source?: string;
}

export interface UseEconomyHistoryResult {
  entries: EconomyEventEntry[];
  status: HistoryStatus;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  filters: HistoryFilters;
  setFilters: (filters: HistoryFilters) => void;
  loadMore: () => Promise<void>;
  reload: () => Promise<void>;
  /** Insert a live entry at the top without moving the keyset cursor. */
  prependLive: (entry: EconomyEventEntry) => void;
}

/**
 * Keyset "load more" history state, shared by the player tab and server feed.
 * `load` is the mode-specific fetch (player vs server). Changing filters resets
 * the list + cursor; loadMore appends via `before=nextCursor` and de-dupes by
 * sequenceNo; live inserts prepend without touching the cursor (FR-002/005,
 * SC-003).
 */
export function useEconomyHistory(
  load: (query: HistoryQuery) => Promise<EconomyHistoryResponse>,
  options?: { pageSize?: number; initialFilters?: HistoryFilters },
): UseEconomyHistoryResult {
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;
  const loadRef = useRef(load);
  loadRef.current = load;

  const [entries, setEntries] = useState<EconomyEventEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [status, setStatus] = useState<HistoryStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filters, setFiltersState] = useState<HistoryFilters>(
    options?.initialFilters ?? {},
  );

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const res = await loadRef.current({ ...filters, limit: pageSize });
      rememberNames(res.entries);
      setEntries(res.entries);
      setNextCursor(res.nextCursor);
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(err, "Der Verlauf konnte nicht geladen werden."),
        );
        setStatus("error");
      }
    }
  }, [filters, pageSize]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const loadMore = useCallback(async () => {
    if (nextCursor == null || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await loadRef.current({
        ...filters,
        before: nextCursor,
        limit: pageSize,
      });
      rememberNames(res.entries);
      setEntries((prev) => {
        const seen = new Set(prev.map((e) => e.sequenceNo));
        const fresh = res.entries.filter((e) => !seen.has(e.sequenceNo));
        return [...prev, ...fresh];
      });
      setNextCursor(res.nextCursor);
    } catch (err) {
      setError(
        describeApiError(err, "Weitere Einträge konnten nicht geladen werden."),
      );
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, filters, pageSize]);

  const setFilters = useCallback((next: HistoryFilters) => {
    setFiltersState(next);
  }, []);

  const prependLive = useCallback((entry: EconomyEventEntry) => {
    setEntries((prev) =>
      prev.some((e) => e.sequenceNo === entry.sequenceNo)
        ? prev
        : [entry, ...prev],
    );
    // Intentionally does NOT change nextCursor: live inserts must not corrupt
    // the pagination window.
  }, []);

  return {
    entries,
    status,
    error,
    hasMore: nextCursor != null,
    loadingMore,
    filters,
    setFilters,
    loadMore,
    reload,
    prependLive,
  };
}
