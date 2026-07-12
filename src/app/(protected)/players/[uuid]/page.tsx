"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { ArrowLeft, Loader2, RefreshCw, ShieldX } from "lucide-react";

import { rememberPlayer } from "@/lib/recent-players";
import { isValidMinecraftName } from "@/lib/minecraft";
import { usePlayerName } from "@/hooks/use-player-name";
import { useRoles } from "@/hooks/use-roles";
import { useAuth } from "@/auth/auth-context";
import { PERMISSION_CASINO_STATS, PERMISSION_ECONOMY_READ } from "@/lib/config";
import type { PlayerSummary } from "@/lib/api/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlayerEconomyTab } from "@/components/economy/player-economy-tab";
import { PlayerCasinoTab } from "@/components/casino/player-casino-tab";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CopyChip, shortenUuid } from "@/components/copy-chip";
import { FullScreenLoader } from "@/components/full-screen-loader";
import { SkinViewer3D } from "@/components/player/skin-viewer";
import { PlayerGrants } from "@/components/player/player-grants";

/** Future per-player areas — shown disabled until the backend provides them. */
const UPCOMING_TABS = [{ value: "stats", label: "Statistiken" }];

function PlayerDetail() {
  const params = useParams<{ uuid: string }>();
  const uuid = params.uuid;
  // The ?name= hint is user-controllable; only trust it when it's a syntactically
  // valid Minecraft name (optimistic display until the backend confirms).
  const rawName = useSearchParams().get("name");
  const hintedName = isValidMinecraftName(rawName) ? rawName : null;
  // Backend-authoritative name (uuid->name). Overrides the hint once resolved,
  // so a spoofed ?name= can't stick; falls back to the hint until it arrives.
  const verifiedName = usePlayerName(uuid);
  const name = verifiedName ?? hintedName;
  const displayName = name ?? uuid;

  // Record the view for the "recently viewed" list — prefers the verified name,
  // so chips render a readable, non-spoofed label once the backend confirms it.
  useEffect(() => {
    if (name) rememberPlayer({ uuid, name });
  }, [uuid, name]);

  const player: PlayerSummary = { uuid, name: displayName };
  const { roles, status, error, reload } = useRoles();
  const { can } = useAuth();
  // Economy is gated by its own node; hide the tab entirely when it's missing.
  const canEconomy = can(PERMISSION_ECONOMY_READ);
  // Casino stats are gated by their own node (permission.casino.stats), independent
  // of economy — hide the tab entirely when it's missing.
  const canCasino = can(PERMISSION_CASINO_STATS);

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/players">
          <ArrowLeft aria-hidden />
          Spieler
        </Link>
      </Button>

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Identity + 3D skin */}
        <aside className="space-y-4">
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-4">
              <SkinViewer3D uuid={uuid} name={name} className="h-[340px]" />
              <div className="flex w-full min-w-0 flex-col items-center gap-1.5">
                <p className="max-w-full truncate text-lg font-semibold">
                  {displayName}
                </p>
                <CopyChip
                  value={uuid}
                  display={shortenUuid(uuid)}
                  label="UUID kopieren"
                />
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* Per-player areas */}
        <div className="min-w-0">
          {status === "loading" && (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Wird geladen …
            </div>
          )}

          {status === "forbidden" && (
            <Alert>
              <ShieldX className="h-4 w-4" />
              <AlertTitle>Keine Berechtigung</AlertTitle>
              <AlertDescription>
                Dir fehlt die Berechtigung <code>permission.read</code>, um die
                Daten dieses Spielers zu sehen.
              </AlertDescription>
            </Alert>
          )}

          {status === "error" && (
            <Alert variant="destructive">
              <AlertTitle>Fehler beim Laden</AlertTitle>
              <AlertDescription className="flex flex-col items-start gap-3">
                <span>{error}</span>
                <Button variant="outline" size="sm" onClick={() => void reload()}>
                  <RefreshCw aria-hidden />
                  Erneut versuchen
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {status === "ready" && (
            <Tabs defaultValue="permissions">
              <TabsList>
                <TabsTrigger value="permissions">Berechtigungen</TabsTrigger>
                {canEconomy && (
                  <TabsTrigger value="economy">Economy</TabsTrigger>
                )}
                {canCasino && (
                  <TabsTrigger value="casino">Casino</TabsTrigger>
                )}
                {UPCOMING_TABS.map((tab) => (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    disabled
                    className="gap-1.5"
                  >
                    {tab.label}
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                      bald
                    </Badge>
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value="permissions" className="pt-4">
                <PlayerGrants player={player} roles={roles} />
              </TabsContent>
              {canEconomy && (
                <TabsContent value="economy" className="pt-4">
                  <PlayerEconomyTab uuid={uuid} playerName={displayName} />
                </TabsContent>
              )}
              {canCasino && (
                <TabsContent value="casino" className="pt-4">
                  <PlayerCasinoTab uuid={uuid} />
                </TabsContent>
              )}
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PlayerDetailPage() {
  // useSearchParams requires a Suspense boundary in the App Router.
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <PlayerDetail />
    </Suspense>
  );
}
