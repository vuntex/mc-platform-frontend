"use client";

import { useSyncExternalStore } from "react";

import {
  getRecentPlayersServerSnapshot,
  getRecentPlayersSnapshot,
  subscribeRecentPlayers,
  type RecentPlayer,
} from "@/lib/recent-players";

/**
 * Recently viewed players (localStorage-backed), newest first. Re-renders the
 * caller whenever the list changes — including writes from other components,
 * e.g. the player detail page recording a view.
 */
export function useRecentPlayers(): RecentPlayer[] {
  return useSyncExternalStore(
    subscribeRecentPlayers,
    getRecentPlayersSnapshot,
    getRecentPlayersServerSnapshot,
  );
}
