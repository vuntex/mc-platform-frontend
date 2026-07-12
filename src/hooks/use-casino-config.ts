"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getConfigSnapshot,
  publishSlotModel,
  updateScalars,
} from "@/lib/api/casino-config";
import {
  describeApiError,
  getApiErrorBody,
  getErrorCode,
  getStatus,
  isForbidden,
} from "@/lib/api/errors";
import type {
  ConfigGroup,
  ConfigSnapshotResponse,
  ModelVerdict,
  ScalarChange,
  SlotModelPublishRequest,
} from "@/lib/api/casino-config-types";
import type { CasinoControlStatus } from "@/components/casino-control/casino-control-states";

/**
 * Unified outcome of a save/publish attempt — the guardrail-state UI renders this
 * directly. `out_of_band` / `hard_block` carry the backend's own message (which
 * names the concrete computed RTP value); `success` carries the computed RTP +
 * verdict from the response.
 */
export type ConfigSaveOutcome =
  | {
      kind: "success";
      computedRtpBps: number | null;
      verdict?: ModelVerdict | string;
      newModelVersion?: number;
      spins?: number;
      message: string;
    }
  | { kind: "out_of_band"; message: string; backendMessage: string | null }
  | { kind: "hard_block"; message: string; backendMessage: string | null }
  | { kind: "simulation_failed"; message: string }
  | { kind: "version_conflict"; message: string }
  | { kind: "invalid"; message: string }
  | { kind: "error"; message: string };

export interface SaveOpts {
  force: boolean;
  reason?: string;
}

export interface UseCasinoConfigResult {
  snapshot: ConfigSnapshotResponse | null;
  status: CasinoControlStatus;
  error: string | null;
  /** True while any save/publish is in flight (locks the forms). */
  saving: boolean;
  /** Epoch-ms of the last successful snapshot read (freshness hint). */
  lastUpdatedAt: number | null;
  reload: () => Promise<void>;
  /** PUT a group's scalar changes (each carrying its expectedVersion). */
  saveScalars: (
    group: ConfigGroup,
    changes: ScalarChange[],
    opts: SaveOpts,
  ) => Promise<ConfigSaveOutcome>;
  /** Publish a slot model (runs the RTP simulation guardrail server-side). */
  publishModel: (req: SlotModelPublishRequest) => Promise<ConfigSaveOutcome>;
}

/** Map a caught API error to a save outcome by backend code + status. */
function errorToOutcome(err: unknown): ConfigSaveOutcome {
  const status = getStatus(err);
  const code = getErrorCode(err);
  const backendMessage = getApiErrorBody(err)?.message ?? null;
  const message = describeApiError(
    err,
    "Der Speichervorgang ist fehlgeschlagen.",
  );
  if (code === "version_conflict" || status === 409) {
    return { kind: "version_conflict", message };
  }
  if (code === "rtp_hard_block") {
    return { kind: "hard_block", message, backendMessage };
  }
  if (code === "rtp_out_of_band") {
    return { kind: "out_of_band", message, backendMessage };
  }
  if (code === "simulation_failed") {
    return { kind: "simulation_failed", message };
  }
  if (code === "invalid_request" || status === 400) {
    return { kind: "invalid", message };
  }
  return { kind: "error", message };
}

/**
 * Loads the casino config snapshot (scalar groups + active slot model) and exposes
 * the write commands. The load is gated by `permission.casino.config.view` (403 ->
 * forbidden); writes need the edit node (403 -> a save outcome, never a silent
 * no-op). Optimistic concurrency is honoured by sending the per-scalar version;
 * a 409 becomes a `version_conflict` outcome and the snapshot is reloaded so the
 * admin re-applies the change against fresh versions. Every successful write
 * reloads the snapshot so the next edit carries current OCC tokens.
 */
export function useCasinoConfig(): UseCasinoConfigResult {
  const [snapshot, setSnapshot] = useState<ConfigSnapshotResponse | null>(null);
  const [status, setStatus] = useState<CasinoControlStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setSnapshot(await getConfigSnapshot());
      setStatus("ready");
      setLastUpdatedAt(Date.now());
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(
            err,
            "Die Casino-Konfiguration konnte nicht geladen werden.",
          ),
        );
        setStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Silent refresh on focus/visibility so a second editor never acts on a stale
  // snapshot (there is no live push). Guarded against firing mid-save and de-duped
  // within 1s — mirrors use-casino-control.
  const savingRef = useRef(false);
  useEffect(() => {
    savingRef.current = saving;
  }, [saving]);
  const lastFocusReloadRef = useRef(0);
  useEffect(() => {
    const refresh = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (savingRef.current) return;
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

  const saveScalars = useCallback(
    async (
      group: ConfigGroup,
      changes: ScalarChange[],
      opts: SaveOpts,
    ): Promise<ConfigSaveOutcome> => {
      setSaving(true);
      try {
        const res = await updateScalars(group, {
          changes,
          force: opts.force,
          ...(opts.reason && opts.reason.trim()
            ? { reason: opts.reason.trim() }
            : {}),
        });
        await reload(); // fresh OCC versions for the next edit
        return {
          kind: "success",
          computedRtpBps: res.computedRtpBps,
          message:
            res.computedRtpBps !== null
              ? "Gespeichert. Der berechnete RTP liegt im zulässigen Rahmen."
              : "Änderungen gespeichert.",
        };
      } catch (err) {
        const outcome = errorToOutcome(err);
        if (outcome.kind === "version_conflict") {
          await reload();
        }
        return outcome;
      } finally {
        setSaving(false);
      }
    },
    [reload],
  );

  const publishModel = useCallback(
    async (req: SlotModelPublishRequest): Promise<ConfigSaveOutcome> => {
      setSaving(true);
      try {
        const res = await publishSlotModel(req);
        // Defensive: a 200 that still reports HARD_BLOCK is treated as blocked.
        if (res.verdict === "HARD_BLOCK") {
          await reload();
          return {
            kind: "hard_block",
            message:
              "Speichern blockiert: Die Simulation meldet einen RTP von 100 % oder höher.",
            backendMessage: null,
          };
        }
        await reload();
        return {
          kind: "success",
          computedRtpBps: res.rtpBps,
          verdict: res.verdict,
          newModelVersion: res.newModelVersion,
          spins: res.spins,
          message:
            res.verdict === "WARN"
              ? `Neues Modell v${res.newModelVersion} veröffentlicht (erzwungen, außerhalb des Normalbands).`
              : `Neues Modell v${res.newModelVersion} veröffentlicht.`,
        };
      } catch (err) {
        const outcome = errorToOutcome(err);
        if (outcome.kind === "version_conflict") {
          await reload();
        }
        return outcome;
      } finally {
        setSaving(false);
      }
    },
    [reload],
  );

  return {
    snapshot,
    status,
    error,
    saving,
    lastUpdatedAt,
    reload,
    saveScalars,
    publishModel,
  };
}
