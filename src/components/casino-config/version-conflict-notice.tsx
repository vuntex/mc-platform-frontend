"use client";

import { GitMerge, RefreshCw } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * Optimistic-concurrency conflict: someone else changed this config in the
 * meantime. We do NOT silently overwrite — the snapshot has already been reloaded
 * to the current server state; this asks the admin to consciously re-apply their
 * change against it.
 */
export function VersionConflictNotice({
  onReload,
  reloading,
}: {
  onReload: () => void;
  reloading?: boolean;
}) {
  return (
    <Alert variant="destructive">
      <GitMerge className="h-4 w-4" />
      <AlertTitle>Versions-Konflikt</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        <span>
          Diese Konfiguration wurde zwischenzeitlich von jemand anderem geändert.
          Deine Eingabe wurde <strong>nicht</strong> gespeichert. Die aktuelle
          Version wurde neu geladen – bitte prüfe sie und wende deine Änderung
          bewusst erneut an.
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={onReload}
          disabled={reloading}
        >
          <RefreshCw
            className={reloading ? "animate-spin" : undefined}
            aria-hidden
          />
          Neu laden
        </Button>
      </AlertDescription>
    </Alert>
  );
}
