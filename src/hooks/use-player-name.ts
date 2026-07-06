"use client";

import { useEffect, useState } from "react";

import { getPlayer } from "@/lib/api/permission";
import { rememberName } from "@/lib/economy/name-cache";

/**
 * Resolve a player's backend-authoritative name from their UUID, seeding the
 * shared name cache so other surfaces (e.g. economy) benefit too. Returns null
 * until resolved — and stays null if the player is unknown (404) or the lookup
 * fails (network / endpoint not yet deployed). This is a background enhancement:
 * no error is surfaced and no loading UI is shown; callers fall back to their
 * optimistic display name until (and unless) the authoritative name arrives.
 */
export function usePlayerName(uuid: string): string | null {
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setName(null);

    (async () => {
      try {
        const player = await getPlayer(uuid);
        if (!cancelled && player.name) {
          rememberName(uuid, player.name);
          setName(player.name);
        }
      } catch {
        // Unknown player / endpoint unavailable — keep null; caller falls back.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uuid]);

  return name;
}
