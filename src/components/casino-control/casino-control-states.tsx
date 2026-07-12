"use client";

import { Loader2, RefreshCw, ShieldX } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Shared view status for the control surface (mirrors the casino-stats hooks). */
export type CasinoControlStatus = "loading" | "ready" | "forbidden" | "error";

/** Result of a single command (toggle / maintenance / hard-stop), for user feedback. */
export interface ControlFeedback {
  tone: "success" | "error";
  message: string;
}

/**
 * Clean no-access state. Rendered instead of a broken surface — the backend 403
 * is authoritative; this is the friendly UX. `node` names the missing permission.
 */
export function ControlForbidden({
  node = "permission.casino.control",
  label = "die Casino-Steuerung",
}: {
  node?: string;
  label?: string;
}) {
  return (
    <Alert>
      <ShieldX className="h-4 w-4" />
      <AlertTitle>Keine Berechtigung</AlertTitle>
      <AlertDescription>
        Dir fehlt die Berechtigung <code>{node}</code>, um {label} zu sehen.
      </AlertDescription>
    </Alert>
  );
}

/** Load error with a retry action. */
export function ControlError({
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

/** Inline loading spinner. */
export function ControlLoading({ label = "Wird geladen …" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {label}
    </div>
  );
}

/** A muted placeholder block for progressive loading. */
export function ControlSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-muted ${className ?? "h-24"}`}
      aria-hidden
    />
  );
}
