import {
  EventStreamContentType,
  fetchEventSource,
} from "@microsoft/fetch-event-source";

import { API_BASE_URL } from "@/lib/config";
import { refreshSession } from "@/lib/api/client";
import { getAccessToken } from "@/lib/api/token-store";
import type { BalanceStreamEvent } from "@/lib/api/economy-types";

/**
 * Fetch-based SSE client for the economy live stream.
 *
 * Why fetch-SSE and not native EventSource: the stream requires an
 * `Authorization: Bearer` header, which EventSource cannot send. This client
 * injects the current in-memory token on every (re)connect via a custom `fetch`,
 * so a token rotated by the single-flight refresh is picked up on reconnect —
 * no cookie bridge, no second auth stack (reuses refreshSession()).
 *
 * On 401 it awaits the shared single-flight refresh, then reconnects; on 403 it
 * stops (surfaced as a permission error); other drops reconnect with backoff.
 * There is no event replay — callers recover missed data via the read endpoints.
 */

class RetriableError extends Error {}
class FatalError extends Error {}

/** Build the absolute stream URL, optionally filtered to one player. */
export function makeStreamUrl(path: string, player?: string): string {
  const base = `${API_BASE_URL}${path}`;
  return player ? `${base}?player=${encodeURIComponent(player)}` : base;
}

/**
 * Staleness gate: drop out-of-order/stale frames so a newer known balance is
 * never overwritten by an older one. Keyed per (playerUuid, currencyCode) using
 * the frame `version` (= sequenceNo). Returns a predicate: true = keep & apply.
 */
export function createStalenessGate(): (frame: BalanceStreamEvent) => boolean {
  const versions = new Map<string, number>();
  return (frame) => {
    const key = `${frame.playerUuid}:${frame.currencyCode}`;
    const last = versions.get(key);
    if (last !== undefined && frame.version <= last) return false;
    versions.set(key, frame.version);
    return true;
  };
}

export interface EconomyStreamOptions {
  /** Endpoint path (e.g. API_ENDPOINTS.economy.stream). */
  path: string;
  /** Filter to a single player (per-player tab); omit for the server-wide ticker. */
  player?: string;
  /** Called with each FRESH (staleness-passed) frame. */
  onEvent: (frame: BalanceStreamEvent) => void;
  /** Called when the stream is permanently denied (403) or gives up. */
  onError?: (error: unknown) => void;
}

export interface EconomyStreamHandle {
  close: () => void;
}

const MAX_BACKOFF_MS = 15_000;
const BASE_BACKOFF_MS = 1_000;

/** Open the economy SSE stream. Returns a handle whose close() aborts + cleans up. */
export function openEconomyStream(
  opts: EconomyStreamOptions,
): EconomyStreamHandle {
  const controller = new AbortController();
  const gate = createStalenessGate();
  let attempt = 0;

  void fetchEventSource(makeStreamUrl(opts.path, opts.player), {
    signal: controller.signal,
    openWhenHidden: true, // keep the live view current in a background tab
    // Inject the CURRENT token on every (re)connect so a rotated token is used.
    fetch: (input, init) => {
      const token = getAccessToken();
      const headers = new Headers(init?.headers);
      if (token) headers.set("Authorization", `Bearer ${token}`);
      return window.fetch(input, { ...init, headers });
    },
    async onopen(response) {
      if (
        response.ok &&
        response.headers.get("content-type")?.startsWith(EventStreamContentType)
      ) {
        attempt = 0; // healthy connection resets backoff
        return;
      }
      if (response.status === 401) {
        // Await the shared single-flight refresh, then let onerror reconnect
        // with the fresh token (no second refresh is started).
        await refreshSession();
        throw new RetriableError();
      }
      if (response.status === 403) {
        throw new FatalError("permission_denied");
      }
      throw new RetriableError();
    },
    onmessage(ev) {
      if (!ev.data) return;
      let frame: BalanceStreamEvent;
      try {
        frame = JSON.parse(ev.data) as BalanceStreamEvent;
      } catch {
        return; // ignore malformed frames rather than tearing down the stream
      }
      if (gate(frame)) opts.onEvent(frame);
    },
    onerror(err) {
      if (err instanceof FatalError) {
        opts.onError?.(err);
        throw err; // stop retrying
      }
      // Reconnect with capped exponential backoff.
      attempt += 1;
      return Math.min(BASE_BACKOFF_MS * 2 ** (attempt - 1), MAX_BACKOFF_MS);
    },
  }).catch((err) => {
    // Terminal failure (fatal, or aborted). Aborts are expected on close().
    if (!controller.signal.aborted) opts.onError?.(err);
  });

  return {
    close: () => controller.abort(),
  };
}
