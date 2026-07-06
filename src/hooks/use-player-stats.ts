"use client";

import { useCallback, useEffect, useState } from "react";

import { getPlayerStats } from "@/lib/api/permission";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type { PlayerStatsResponse } from "@/lib/api/types";

export type PlayerStatsStatus = "loading" | "ready" | "forbidden" | "error";

export interface UsePlayerStatsResult {
  stats: PlayerStatsResponse | null;
  status: PlayerStatsStatus;
  error: string | null;
  reload: () => Promise<void>;
}

/**
 * Loads the top-level player counters for the overview row. `forbidden` (missing
 * permission.read) is a friendly state — the caller hides the row rather than
 * showing an error, since the counters are a supplementary enhancement.
 */
export function usePlayerStats(): UsePlayerStatsResult {
  const [stats, setStats] = useState<PlayerStatsResponse | null>(null);
  const [status, setStatus] = useState<PlayerStatsStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const result = await getPlayerStats();
      setStats(result);
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(err, "Statistiken konnten nicht geladen werden."),
        );
        setStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { stats, status, error, reload };
}
