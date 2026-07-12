"use client";

import { useCallback, useEffect, useState } from "react";

import { getCasinoAudit } from "@/lib/api/casino-control";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type { AuditEntryResponse } from "@/lib/api/casino-control-types";
import type { CasinoControlStatus } from "@/components/casino-control/casino-control-states";

/** Backend audit limits (WEB_API.md: 1..200, default 50). No cursor/keyset paging. */
export const AUDIT_MIN_LIMIT = 50;
export const AUDIT_MAX_LIMIT = 200;

export interface UseCasinoAuditResult {
  entries: AuditEntryResponse[];
  status: CasinoControlStatus;
  error: string | null;
  /** The requested limit (rows may be fewer if the server has less history). */
  limit: number;
  /** True while a re-fetch is in flight but rows are already shown (refresh/load-more). */
  refreshing: boolean;
  /** True when the current page is full — more history MAY exist (until max limit). */
  canLoadMore: boolean;
  reload: () => Promise<void>;
  loadMore: () => void;
}

/**
 * Loads the kill-switch audit history (newest first). The endpoint only supports
 * `?limit=`, so "load more" raises the limit and re-fetches (capped at 200) —
 * there is no cursor. 403 -> `forbidden` (the audit node is separate from the
 * control node), other failures -> `error`.
 */
export function useCasinoAudit(): UseCasinoAuditResult {
  const [entries, setEntries] = useState<AuditEntryResponse[]>([]);
  const [status, setStatus] = useState<CasinoControlStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(AUDIT_MIN_LIMIT);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (nextLimit: number) => {
    // First load shows the skeleton; a re-fetch keeps existing rows mounted.
    setStatus((s) => (s === "ready" ? "ready" : "loading"));
    setRefreshing(true);
    setError(null);
    try {
      const rows = await getCasinoAudit(nextLimit);
      setEntries(rows);
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(err, "Die Historie konnte nicht geladen werden."),
        );
        setStatus("error");
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(limit);
  }, [load, limit]);

  const reload = useCallback(() => load(limit), [load, limit]);
  const loadMore = useCallback(
    () => setLimit((l) => Math.min(AUDIT_MAX_LIMIT, l + AUDIT_MIN_LIMIT)),
    [],
  );

  const canLoadMore =
    limit < AUDIT_MAX_LIMIT && entries.length >= limit && status === "ready";

  return {
    entries,
    status,
    error,
    limit,
    refreshing,
    canLoadMore,
    reload,
    loadMore,
  };
}
