"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Frontend-only anti-spam guard for the manual refresh (backend is unaffected). */
export const REFRESH_COOLDOWN_MS = 10_000;

/**
 * "Aktualisieren" control with a client-side cooldown: after a refresh it stays
 * disabled for REFRESH_COOLDOWN_MS (and while the fetch is in flight), showing a
 * countdown so the constraint is visible rather than the button just going dead.
 * This is a UX affordance only — it does not replace any backend rate limiting.
 */
export function CasinoRefreshButton({
  onRefresh,
  refreshing,
}: {
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const remainingMs = Math.max(0, cooldownUntil - now);
  const cooling = remainingMs > 0;
  const disabled = refreshing || cooling;

  // Tick while cooling down so the countdown updates; stops once it elapses.
  useEffect(() => {
    if (!cooling) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [cooling]);

  const handleClick = () => {
    if (disabled) return;
    setCooldownUntil(Date.now() + REFRESH_COOLDOWN_MS);
    setNow(Date.now());
    onRefresh();
  };

  const remainingS = Math.ceil(remainingMs / 1000);

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleClick}
      disabled={disabled}
      aria-label="Casino-Statistiken aktualisieren"
    >
      <RefreshCw className={refreshing ? "animate-spin" : undefined} aria-hidden />
      {cooling ? `Aktualisieren (${remainingS}s)` : "Aktualisieren"}
    </Button>
  );
}
