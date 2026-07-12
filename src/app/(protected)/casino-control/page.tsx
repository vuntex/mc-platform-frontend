"use client";

import { RefreshCw } from "lucide-react";

import { useAuth } from "@/auth/auth-context";
import {
  PERMISSION_CASINO_AUDIT,
  PERMISSION_CASINO_CONTROL,
  PERMISSION_CASINO_KILLSWITCH,
} from "@/lib/config";
import { useCasinoControl } from "@/hooks/use-casino-control";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CasinoStatusOverview } from "@/components/casino-control/casino-status-overview";
import { CasinoControlPanel } from "@/components/casino-control/casino-control-panel";
import { CasinoHardStopCard } from "@/components/casino-control/casino-hard-stop-card";
import { CasinoActionFeedback } from "@/components/casino-control/casino-action-feedback";
import { CasinoLastUpdated } from "@/components/casino-control/casino-last-updated";
import { CasinoAuditTable } from "@/components/casino-control/casino-audit-table";
import {
  ControlError,
  ControlForbidden,
  ControlSkeleton,
} from "@/components/casino-control/casino-control-states";

/** First-load placeholder mirroring the page layout (overview + controls). */
function ControlPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy aria-label="Casino-Status wird geladen">
      <ControlSkeleton className="h-28 w-full" />
      <ControlSkeleton className="h-32 w-full" />
      <div className="grid gap-4 sm:grid-cols-2">
        <ControlSkeleton className="h-40 w-full" />
        <ControlSkeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

export default function CasinoControlPage() {
  const { can } = useAuth();
  const canControl = can(PERMISSION_CASINO_CONTROL);
  const canKillswitch = can(PERMISSION_CASINO_KILLSWITCH);
  const canAudit = can(PERMISSION_CASINO_AUDIT);

  const {
    data,
    status,
    error,
    pending,
    feedback,
    lastUpdatedAt,
    reload,
    onToggleGame,
    onSetMaintenance,
    onHardStop,
  } = useCasinoControl();

  const refreshing = status === "loading" && data !== null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Casino-Notschalter
          </h1>
          <p className="text-sm text-muted-foreground">
            Casino ohne Redeploy schließen – global oder pro Spiel. Die
            Durchsetzung liegt im Backend; dieses Panel liest den Zustand und
            sendet Befehle.
          </p>
        </div>
        {data && (
          <div className="flex flex-col items-end gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void reload()}
              disabled={refreshing}
              aria-label="Status aktualisieren"
            >
              <RefreshCw className={refreshing ? "animate-spin" : undefined} aria-hidden />
              Status aktualisieren
            </Button>
            <CasinoLastUpdated at={lastUpdatedAt} />
          </div>
        )}
      </header>

      {feedback && <CasinoActionFeedback feedback={feedback} />}

      {status === "forbidden" ? (
        <ControlForbidden />
      ) : status === "error" && !data ? (
        <ControlError
          message={error ?? "Unbekannter Fehler."}
          onRetry={() => void reload()}
        />
      ) : !data ? (
        <ControlPageSkeleton />
      ) : (
        <Tabs defaultValue="control" className="space-y-4">
          {canAudit && (
            <TabsList>
              <TabsTrigger value="control">Bedienung</TabsTrigger>
              <TabsTrigger value="audit">Historie</TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="control" className="space-y-6">
            <CasinoStatusOverview data={data} />
            <CasinoControlPanel
              data={data}
              pending={pending}
              canControl={canControl}
              onToggleGame={onToggleGame}
              onSetMaintenance={onSetMaintenance}
            />
            {canKillswitch && (
              <CasinoHardStopCard
                running={pending === "HARD_STOP"}
                busy={pending !== null}
                onHardStop={onHardStop}
              />
            )}
          </TabsContent>

          {canAudit && (
            <TabsContent value="audit">
              <CasinoAuditTable />
            </TabsContent>
          )}
        </Tabs>
      )}
    </div>
  );
}
