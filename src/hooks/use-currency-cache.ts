"use client";

import { useSyncExternalStore } from "react";

import {
  getCurrencyVersion,
  subscribeCurrencies,
} from "@/lib/economy/currency-cache";

/** Re-render when currency metadata (precision/symbol) is learned. */
export function useCurrencyCache(): number {
  return useSyncExternalStore(
    subscribeCurrencies,
    getCurrencyVersion,
    getCurrencyVersion,
  );
}
