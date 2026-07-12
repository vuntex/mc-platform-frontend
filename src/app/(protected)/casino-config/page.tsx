"use client";

import { RefreshCw } from "lucide-react";

import { useAuth } from "@/auth/auth-context";
import {
  PERMISSION_CASINO_CONFIG_EDIT,
  PERMISSION_CASINO_CONFIG_VIEW,
} from "@/lib/config";
import { useCasinoConfig } from "@/hooks/use-casino-config";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CasinoLastUpdated } from "@/components/casino-control/casino-last-updated";
import {
  ControlError,
  ControlForbidden,
  ControlSkeleton,
} from "@/components/casino-control/casino-control-states";
import { ConfigRtpHeader } from "@/components/casino-config/config-rtp-header";
import { ConfigInfoButton } from "@/components/casino-config/config-info";
import { ScalarGroupForm } from "@/components/casino-config/scalar-group-form";
import { ConfigAuditTable } from "@/components/casino-config/config-audit-table";
import { SlotModelEditor } from "@/components/casino-config/slot-model/slot-model-editor";

/** First-load placeholder mirroring the page layout. */
function ConfigPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy aria-label="Konfiguration wird geladen">
      <ControlSkeleton className="h-28 w-full" />
      <ControlSkeleton className="h-10 w-80" />
      <ControlSkeleton className="h-64 w-full" />
    </div>
  );
}

export default function CasinoConfigPage() {
  const { can } = useAuth();
  const canView = can(PERMISSION_CASINO_CONFIG_VIEW);
  const canEdit = can(PERMISSION_CASINO_CONFIG_EDIT);

  const {
    snapshot,
    status,
    error,
    saving,
    lastUpdatedAt,
    reload,
    saveScalars,
    publishModel,
  } = useCasinoConfig();

  const refreshing = status === "loading" && snapshot !== null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Casino-Konfiguration
          </h1>
          <p className="max-w-prose text-sm text-muted-foreground">
            Casino-Parameter und das Slot-Modell zur Laufzeit anpassen. Validierung,
            RTP-Simulation und Berechtigungen sind backend-autoritativ – dieses
            Panel zeigt den Zustand und sendet Änderungen.
          </p>
        </div>
        {snapshot && (
          <div className="flex flex-col items-end gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void reload()}
              disabled={refreshing || saving}
              aria-label="Konfiguration aktualisieren"
            >
              <RefreshCw
                className={refreshing ? "animate-spin" : undefined}
                aria-hidden
              />
              Aktualisieren
            </Button>
            <CasinoLastUpdated at={lastUpdatedAt} />
          </div>
        )}
      </header>

      {status === "forbidden" ? (
        <ControlForbidden
          node="permission.casino.config.view"
          label="die Casino-Konfiguration"
        />
      ) : status === "error" && !snapshot ? (
        <ControlError
          message={error ?? "Unbekannter Fehler."}
          onRetry={() => void reload()}
        />
      ) : !snapshot ? (
        <ConfigPageSkeleton />
      ) : (
        <>
          <ConfigRtpHeader snapshot={snapshot} />

          {!canEdit && (
            <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
              Du hast Lesezugriff auf die Konfiguration. Zum Bearbeiten fehlt{" "}
              <code>permission.casino.config.edit</code>.
            </p>
          )}

          <Tabs defaultValue="crash" className="space-y-4">
            <TabsList>
              <TabsTrigger value="crash">Crash</TabsTrigger>
              <TabsTrigger value="slots">Slots</TabsTrigger>
              <TabsTrigger value="guardrail">Guardrail</TabsTrigger>
              <TabsTrigger value="audit">Verlauf</TabsTrigger>
            </TabsList>

            <TabsContent value="crash">
              <Card className="space-y-4 p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">Crash-Parameter</h2>
                    <p className="text-sm text-muted-foreground">
                      House Edge, Einsatzlimits und Runden-Timing.
                    </p>
                  </div>
                  <ConfigInfoButton topic="crash" />
                </div>
                <ScalarGroupForm
                  group="crash"
                  scalars={snapshot.groups.crash}
                  canEdit={canEdit}
                  saving={saving}
                  onSave={saveScalars}
                  onReload={() => void reload()}
                />
              </Card>
            </TabsContent>

            <TabsContent value="slots" className="space-y-6">
              <Card className="space-y-4 p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">Slots-Parameter</h2>
                    <p className="text-sm text-muted-foreground">
                      Einsatzlimits und die aktive Modell-Version
                      (Rollback-Zeiger).
                    </p>
                  </div>
                  <ConfigInfoButton topic="slots" />
                </div>
                <ScalarGroupForm
                  group="slots"
                  scalars={snapshot.groups.slots}
                  canEdit={canEdit}
                  saving={saving}
                  onSave={saveScalars}
                  onReload={() => void reload()}
                />
              </Card>
              <Card className="space-y-4 p-6">
                <div>
                  <h2 className="text-lg font-semibold">Slot-Modell</h2>
                  <p className="text-sm text-muted-foreground">
                    Symbole, Walzen-Streifen, Gewinnlinien und Auszahlungstabelle.
                    Ein Publish durchläuft die RTP-Simulation.
                  </p>
                </div>
                <SlotModelEditor
                  activeModel={snapshot.activeSlotModel}
                  canEdit={canEdit}
                  saving={saving}
                  onPublish={publishModel}
                  onReload={() => void reload()}
                />
              </Card>
            </TabsContent>

            <TabsContent value="guardrail">
              <Card className="space-y-4 p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">RTP-Guardrail</h2>
                    <p className="text-sm text-muted-foreground">
                      Das Sicherheitsband und die Simulations-Parameter, gegen die
                      das Backend jeden RTP-relevanten Save prüft.
                    </p>
                  </div>
                  <ConfigInfoButton topic="guardrail" />
                </div>
                <ScalarGroupForm
                  group="guardrail"
                  scalars={snapshot.groups.guardrail}
                  canEdit={canEdit}
                  saving={saving}
                  onSave={saveScalars}
                  onReload={() => void reload()}
                />
              </Card>
            </TabsContent>

            <TabsContent value="audit">
              <Card className="p-6">
                <ConfigAuditTable />
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
