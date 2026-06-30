"use client";

import { useEffect, useRef, useState } from "react";

import { searchPlayers } from "@/lib/api/permission";
import { describeApiError } from "@/lib/api/errors";
import type { PlayerSummary } from "@/lib/api/types";

const DEBOUNCE_MS = 250;

export interface PlayerSearchState {
  results: PlayerSummary[];
  loading: boolean;
  error: string | null;
}

/**
 * Debounced player search against /api/web/players/search. An empty query clears
 * results; an empty result set (200 []) is normal, not an error. Stale in-flight
 * responses are discarded so the latest keystroke always wins.
 */
export function usePlayerSearch(query: string): PlayerSearchState {
  const [state, setState] = useState<PlayerSearchState>({
    results: [],
    loading: false,
    error: null,
  });
  const reqId = useRef(0);

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setState({ results: [], loading: false, error: null });
      return;
    }

    const id = ++reqId.current;
    setState((s) => ({ ...s, loading: true }));
    const handle = setTimeout(async () => {
      try {
        const found = await searchPlayers(term);
        if (id === reqId.current) {
          setState({ results: found, loading: false, error: null });
        }
      } catch (err) {
        if (id === reqId.current) {
          setState({
            results: [],
            loading: false,
            error: describeApiError(err, "Suche fehlgeschlagen."),
          });
        }
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(handle);
  }, [query]);

  return state;
}
