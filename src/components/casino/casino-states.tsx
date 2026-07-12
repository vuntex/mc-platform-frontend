"use client";

import { Loader2, RefreshCw, ShieldX } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Shared view status for both casino surfaces (mirrors the economy hooks). */
export type CasinoStatsStatus = "loading" | "ready" | "forbidden" | "error";

/**
 * Clean no-access state (staff without permission.casino.stats). Rendered instead
 * of a broken page — the backend 403 is authoritative; this is the friendly UX.
 */
export function CasinoForbidden() {
  return (
    <Alert>
      <ShieldX className="h-4 w-4" />
      <AlertTitle>Keine Berechtigung</AlertTitle>
      <AlertDescription>
        Dir fehlt die Berechtigung <code>permission.casino.stats</code>, um die
        Casino-Statistiken zu sehen.
      </AlertDescription>
    </Alert>
  );
}

/** Load error with a retry action. */
export function CasinoError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Fehler beim Laden</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        <span>{message}</span>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw aria-hidden />
          Erneut versuchen
        </Button>
      </AlertDescription>
    </Alert>
  );
}

/** Inline loading spinner (matches the economy/player-detail pattern). */
export function CasinoLoading({ label = "Wird geladen …" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {label}
    </div>
  );
}

/** Empty state (e.g. a player / server with no casino activity). */
export function CasinoEmpty({ label }: { label: string }) {
  return <p className="py-8 text-sm text-muted-foreground">{label}</p>;
}

/** A muted placeholder block for progressive per-section loading. */
export function CasinoSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-muted ${className ?? "h-24"}`}
      aria-hidden
    />
  );
}
