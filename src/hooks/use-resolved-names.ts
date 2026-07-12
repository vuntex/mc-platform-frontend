"use client";

import { useEffect, useMemo, useRef } from "react";

import { getPlayer } from "@/lib/api/permission";
import { getCachedName, rememberName } from "@/lib/economy/name-cache";
import { useNameCache } from "@/hooks/use-name-cache";

/**
 * Resolve a batch of player UUIDs to their backend-authoritative names, seeding
 * the shared name cache (so `resolveDisplayName` renders names elsewhere too).
 *
 * Each DISTINCT uuid is looked up at most once — repeated actors across many
 * audit rows cost one request, not one per row. Subscribing to the cache
 * re-renders the caller as names arrive. This is a background enhancement:
 * failures (unknown player, missing permission.read, network) are swallowed and
 * the caller falls back to a shortened UUID via `resolveDisplayName`.
 */
export function useResolvedNames(uuids: ReadonlyArray<string>): void {
  useNameCache(); // re-render when the shared cache learns new names
  const attempted = useRef<Set<string>>(new Set());

  // Stable key over the distinct uuids so the effect only re-runs when the set
  // actually changes (the input array gets a new identity on every fetch).
  const distinct = useMemo(
    () => Array.from(new Set(uuids.filter(Boolean))).sort(),
    [uuids],
  );
  const key = distinct.join(",");

  useEffect(() => {
    for (const uuid of distinct) {
      if (attempted.current.has(uuid) || getCachedName(uuid)) continue;
      attempted.current.add(uuid);
      void getPlayer(uuid)
        .then((player) => {
          if (player?.name) rememberName(uuid, player.name);
        })
        .catch(() => {
          // Unknown player / no permission.read / offline — keep the fallback.
        });
    }
    // `distinct` is derived from `key`; depending on `key` keeps this stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
