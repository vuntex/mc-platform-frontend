"use client";

import { useCallback, useState } from "react";

import { adjustPlayerChips } from "@/lib/api/economy";
import { describeApiError } from "@/lib/api/errors";
import type {
  AdjustChipsRequest,
  AdjustChipsResponse,
} from "@/lib/api/economy-types";

export interface UseChipAdjustmentResult {
  /**
   * POST the adjustment. Returns the fresh authoritative result on success, or
   * null on failure (with `error` set). Safe to retry with the SAME request
   * (same idempotencyKey) — the backend replays without a second effect.
   */
  submit: (req: AdjustChipsRequest) => Promise<AdjustChipsResponse | null>;
  /** True while a request is in flight — drives the disabled/loading button. */
  pending: boolean;
  /** Last submit error (mapped German message), or null. */
  error: string | null;
  clearError: () => void;
}

/**
 * Owns the single write for a manual chip adjustment: in-flight state and a
 * mapped error. It deliberately does NOT own the idempotency key or the success
 * message — the dialog mints a fresh key per intent (reused across retries) and
 * the tab renders the authoritative success feedback, so a balance change is
 * never reported ambiguously.
 */
export function useChipAdjustment(uuid: string): UseChipAdjustmentResult {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (req: AdjustChipsRequest) => {
      setPending(true);
      setError(null);
      try {
        return await adjustPlayerChips(uuid, req);
      } catch (err) {
        setError(
          describeApiError(err, "Die Anpassung konnte nicht gebucht werden."),
        );
        return null;
      } finally {
        setPending(false);
      }
    },
    [uuid],
  );

  const clearError = useCallback(() => setError(null), []);

  return { submit, pending, error, clearError };
}
