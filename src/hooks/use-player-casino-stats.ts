"use client";

import { useCallback, useEffect, useState } from "react";

import { getPlayerCasinoStats } from "@/lib/api/casino";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type { AdminPlayerCasinoStatsResponse } from "@/lib/api/casino-types";
import type { CasinoStatsStatus } from "@/components/casino/casino-states";

export interface UsePlayerCasinoStatsResult {
  data: AdminPlayerCasinoStatsResponse | null;
  status: CasinoStatsStatus;
  error: string | null;
  /** Re-fetch on demand (manual refresh control; FR-021). */
  reload: () => Promise<void>;
}

/**
 * Loads one player's casino stats (admin view) by uuid, with a manual reload.
 * Works for ANY player (support/moderation). 403 -> `forbidden`, other failures
 * -> `error`; 401 handled by the central client. No polling/stream.
 */
export function usePlayerCasinoStats(uuid: string): UsePlayerCasinoStatsResult {
  const [data, setData] = useState<AdminPlayerCasinoStatsResponse | null>(null);
  const [status, setStatus] = useState<CasinoStatsStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setData(await getPlayerCasinoStats(uuid));
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(
            err,
            "Die Casino-Statistiken konnten nicht geladen werden.",
          ),
        );
        setStatus("error");
      }
    }
  }, [uuid]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, status, error, reload };
}
