"use client";

import { useSyncExternalStore } from "react";

import { getNameVersion, subscribeNames } from "@/lib/economy/name-cache";

/**
 * Re-render the caller whenever the player-name cache learns new names, so
 * UUID->name resolutions (e.g. for SSE-driven rows) update in place. Returns the
 * cache version (usually ignored — subscribing is the point).
 */
export function useNameCache(): number {
  return useSyncExternalStore(
    subscribeNames,
    getNameVersion,
    getNameVersion,
  );
}
