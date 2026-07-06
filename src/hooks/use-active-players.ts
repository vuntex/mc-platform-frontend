"use client";

import { useCallback, useEffect, useState } from "react";

import { getActivePlayers } from "@/lib/api/permission";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import { rememberName } from "@/lib/economy/name-cache";
import type { RecentPlayerSummary } from "@/lib/api/types";

export type ActivePlayersStatus = "loading" | "ready" | "forbidden" | "error";

export interface UseActivePlayersResult {
  players: RecentPlayerSummary[];
  status: ActivePlayersStatus;
  error: string | null;
  reload: () => Promise<void>;
}

/**
 * Loads recently-active players (online first, then lastSeen desc) and seeds the
 * shared name cache from the result. `forbidden` is a friendly state (missing
 * permission.read), not a load error — callers hide the section in that case.
 */
export function useActivePlayers(limit = 12): UseActivePlayersResult {
  const [players, setPlayers] = useState<RecentPlayerSummary[]>([]);
  const [status, setStatus] = useState<ActivePlayersStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const result = await getActivePlayers(limit);
      for (const p of result) rememberName(p.uuid, p.name);
      setPlayers(result);
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(err, "Aktive Spieler konnten nicht geladen werden."),
        );
        setStatus("error");
      }
    }
  }, [limit]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { players, status, error, reload };
}
