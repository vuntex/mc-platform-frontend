"use client";

import { useCallback, useEffect, useState } from "react";

import { getConfigAudit } from "@/lib/api/casino-config";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type { ConfigAuditEntryResponse } from "@/lib/api/casino-config-types";
import type { CasinoControlStatus } from "@/components/casino-control/casino-control-states";

/** Backend audit limits (WEB_API.md: 1..200, default 50). No cursor/keyset paging. */
export const CONFIG_AUDIT_MIN_LIMIT = 50;
export const CONFIG_AUDIT_MAX_LIMIT = 200;

export interface UseCasinoConfigAuditResult {
  entries: ConfigAuditEntryResponse[];
  status: CasinoControlStatus;
  error: string | null;
  limit: number;
  /** True while re-fetching but rows are already shown (refresh / load-more). */
  refreshing: boolean;
  /** True when the page is full — more history MAY exist (until max limit). */
  canLoadMore: boolean;
  reload: () => Promise<void>;
  loadMore: () => void;
}

/**
 * Loads the config change history (newest first). Same shape as the kill-switch
 * audit hook: `?limit=` only (no cursor) — "load more" raises the limit up to 200.
 * Gated by `permission.casino.config.view` (403 -> forbidden).
 */
export function useCasinoConfigAudit(): UseCasinoConfigAuditResult {
  const [entries, setEntries] = useState<ConfigAuditEntryResponse[]>([]);
  const [status, setStatus] = useState<CasinoControlStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(CONFIG_AUDIT_MIN_LIMIT);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (nextLimit: number) => {
    setStatus((s) => (s === "ready" ? "ready" : "loading"));
    setRefreshing(true);
    setError(null);
    try {
      setEntries(await getConfigAudit(nextLimit));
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
    () =>
      setLimit((l) => Math.min(CONFIG_AUDIT_MAX_LIMIT, l + CONFIG_AUDIT_MIN_LIMIT)),
    [],
  );

  const canLoadMore =
    limit < CONFIG_AUDIT_MAX_LIMIT &&
    entries.length >= limit &&
    status === "ready";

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
