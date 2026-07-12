"use client";

import { useCallback, useEffect, useState } from "react";

import { getServerCasinoStats } from "@/lib/api/casino";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type { ServerCasinoStatsResponse } from "@/lib/api/casino-types";
import type { CasinoStatsStatus } from "@/components/casino/casino-states";

export interface UseServerCasinoStatsResult {
  data: ServerCasinoStatsResponse | null;
  status: CasinoStatsStatus;
  error: string | null;
  /** Re-fetch on demand (manual refresh control; FR-021). */
  reload: () => Promise<void>;
}

/**
 * Loads the server-wide casino aggregate on navigation, with a manual reload.
 * 403 -> `forbidden` (clean no-access), other failures -> `error`; 401 is handled
 * by the central client (silent refresh), never reaching here. No polling/stream.
 */
export function useServerCasinoStats(): UseServerCasinoStatsResult {
  const [data, setData] = useState<ServerCasinoStatsResponse | null>(null);
  const [status, setStatus] = useState<CasinoStatsStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setData(await getServerCasinoStats());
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
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, status, error, reload };
}
