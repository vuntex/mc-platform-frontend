"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  crashHardStop,
  getCasinoStatus,
  setMaintenance,
  toggleGame,
} from "@/lib/api/casino-control";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type {
  CasinoStatusResponse,
  HardStopResponse,
} from "@/lib/api/casino-control-types";
import type {
  CasinoControlStatus,
  ControlFeedback,
} from "@/components/casino-control/casino-control-states";

/** Which control is mid-command (drives per-control spinners + a global lock). */
export type PendingControl = "GLOBAL" | "CRASH" | "SLOTS" | "HARD_STOP" | null;

export interface UseCasinoControlResult {
  data: CasinoStatusResponse | null;
  status: CasinoControlStatus;
  error: string | null;
  /** Which control is currently mutating, or null. */
  pending: PendingControl;
  /** Last command outcome (success/error), or null. Cleared on the next command. */
  feedback: ControlFeedback | null;
  /** Epoch-ms of the last successful status read/update (for a freshness hint). */
  lastUpdatedAt: number | null;
  /** Re-read the current flag state (public status endpoint). */
  reload: () => Promise<void>;
  /** Toggle one game open/closed. Returns true on success. */
  onToggleGame: (
    game: "CRASH" | "SLOTS",
    enabled: boolean,
    reason: string,
  ) => Promise<boolean>;
  /** Flip global maintenance. Returns true on success. */
  onSetMaintenance: (maintenance: boolean, reason: string) => Promise<boolean>;
  /** Hard-stop Crash. Returns the refund result on success, null on failure. */
  onHardStop: (reason: string) => Promise<HardStopResponse | null>;
}

/**
 * Loads the current casino flag state and exposes the write commands. The load
 * reads the PUBLIC status endpoint (any staff can see the state); the commands
 * are gated backend-side (403 -> a per-command error feedback, never a silent
 * no-op). Every command reflects the FRESH state immediately: the toggle PUTs
 * return the new status, and the hard-stop triggers a re-read.
 */
export function useCasinoControl(): UseCasinoControlResult {
  const [data, setData] = useState<CasinoStatusResponse | null>(null);
  const [status, setStatus] = useState<CasinoControlStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingControl>(null);
  const [feedback, setFeedback] = useState<ControlFeedback | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setData(await getCasinoStatus());
      setStatus("ready");
      setLastUpdatedAt(Date.now());
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(err, "Der Casino-Status konnte nicht geladen werden."),
        );
        setStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Keep the display fresh for an admin who is NOT the one acting: when the tab
  // regains focus/visibility, silently re-read the status so a second operator
  // never acts on a stale view (there is no live push for the control state).
  // Guarded so it never yanks state mid-command, and de-duped against the
  // focus+visibilitychange pair firing on the same gesture.
  const pendingRef = useRef<PendingControl>(null);
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  const lastFocusReloadRef = useRef(0);
  useEffect(() => {
    const refresh = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (pendingRef.current !== null) return;
      const now = Date.now();
      if (now - lastFocusReloadRef.current < 1000) return;
      lastFocusReloadRef.current = now;
      void reload();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reload]);

  const onToggleGame = useCallback(
    async (game: "CRASH" | "SLOTS", enabled: boolean, reason: string) => {
      setPending(game);
      setFeedback(null);
      try {
        const trimmed = reason.trim();
        // Path segment is lowercase per the contract (crash|slots; case-insensitive).
        const next = await toggleGame(game.toLowerCase(), {
          enabled,
          ...(trimmed ? { reason: trimmed } : {}),
        });
        setData(next); // PUT response IS the fresh effective status.
        setStatus("ready");
        setLastUpdatedAt(Date.now());
        setFeedback({
          tone: "success",
          message: `${game === "CRASH" ? "Crash" : "Slots"} wurde ${
            enabled ? "geöffnet" : "geschlossen"
          }.`,
        });
        return true;
      } catch (err) {
        setFeedback({
          tone: "error",
          message: describeApiError(
            err,
            "Die Umschaltung konnte nicht durchgeführt werden.",
          ),
        });
        return false;
      } finally {
        setPending(null);
      }
    },
    [],
  );

  const onSetMaintenance = useCallback(
    async (maintenance: boolean, reason: string) => {
      setPending("GLOBAL");
      setFeedback(null);
      try {
        const trimmed = reason.trim();
        const next = await setMaintenance({
          maintenance,
          ...(trimmed ? { reason: trimmed } : {}),
        });
        setData(next);
        setStatus("ready");
        setLastUpdatedAt(Date.now());
        setFeedback({
          tone: "success",
          message: maintenance
            ? "Wartungsmodus aktiviert – das Casino ist jetzt geschlossen."
            : "Wartungsmodus beendet – das Casino ist wieder geöffnet.",
        });
        return true;
      } catch (err) {
        setFeedback({
          tone: "error",
          message: describeApiError(
            err,
            "Der Wartungsmodus konnte nicht umgeschaltet werden.",
          ),
        });
        return false;
      } finally {
        setPending(null);
      }
    },
    [],
  );

  const onHardStop = useCallback(
    async (reason: string) => {
      setPending("HARD_STOP");
      setFeedback(null);
      try {
        const result = await crashHardStop({ reason: reason.trim() });
        setFeedback({
          tone: "success",
          message: result.roundId
            ? `Hard-Stop ausgeführt: Runde abgebrochen, ${result.refundedBets} Einsätze erstattet.`
            : "Hard-Stop ausgeführt: es lief keine Runde, nichts zu erstatten.",
        });
        // Crash stays disabled afterwards — re-read to reflect the closed state.
        await reload();
        return result;
      } catch (err) {
        setFeedback({
          tone: "error",
          message: describeApiError(
            err,
            "Der Hard-Stop konnte nicht ausgeführt werden.",
          ),
        });
        return null;
      } finally {
        setPending(null);
      }
    },
    [reload],
  );

  return {
    data,
    status,
    error,
    pending,
    feedback,
    lastUpdatedAt,
    reload,
    onToggleGame,
    onSetMaintenance,
    onHardStop,
  };
}
