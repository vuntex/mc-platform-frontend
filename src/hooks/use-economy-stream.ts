"use client";

import { useEffect, useRef } from "react";

import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { openEconomyStream } from "@/lib/economy/sse-client";
import type { BalanceStreamEvent } from "@/lib/api/economy-types";

export interface UseEconomyStreamOptions {
  /** Filter to a single player (tab); omit for the server-wide ticker. */
  player?: string;
  /** Set false to not open the stream (e.g. no permission). Default true. */
  enabled?: boolean;
  /** Fresh (staleness-passed) frames. */
  onEvent: (frame: BalanceStreamEvent) => void;
  onError?: (error: unknown) => void;
}

/**
 * Subscribe to the economy SSE stream for the component's lifetime. Reopens only
 * when `player`/`enabled` change; callback identity changes do NOT reconnect
 * (kept in refs). Cleans up (aborts) on unmount.
 */
export function useEconomyStream({
  player,
  enabled = true,
  onEvent,
  onError,
}: UseEconomyStreamOptions): void {
  const onEventRef = useRef(onEvent);
  const onErrorRef = useRef(onError);
  onEventRef.current = onEvent;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!enabled) return;
    const handle = openEconomyStream({
      path: API_ENDPOINTS.economy.stream,
      player,
      onEvent: (frame) => onEventRef.current(frame),
      onError: (err) => onErrorRef.current?.(err),
    });
    return () => handle.close();
  }, [player, enabled]);
}
