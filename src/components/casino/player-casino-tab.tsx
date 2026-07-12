"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePlayerCasinoStats } from "@/hooks/use-player-casino-stats";
import { CasinoRefreshButton } from "@/components/casino/casino-refresh-button";
import { CasinoStatsPanel } from "@/components/casino/casino-stats-panel";
import { HelpBadge } from "@/components/casino/help-badge";
import {
  CasinoEmpty,
  CasinoError,
  CasinoForbidden,
  CasinoSkeleton,
} from "@/components/casino/casino-states";
import { formatEpochMs, gameLabel, NOT_APPLICABLE } from "@/lib/casino/format";
import type { AdminGameStatsBlock } from "@/lib/api/casino-types";

function mostPlayed(perGame: AdminGameStatsBlock[]): string {
  if (perGame.length === 0) return NOT_APPLICABLE;
  const top = perGame.reduce((best, g) =>
    g.stats.plays > best.stats.plays ? g : best,
  );
  return gameLabel(top.game);
}

/** First-load placeholder mirroring the tab layout (total + activity + game panels). */
function PlayerCasinoSkeleton() {
  return (
    <div className="space-y-6" aria-busy aria-label="Casino-Statistiken werden geladen">
      <CasinoSkeleton className="h-44 w-full" />
      <CasinoSkeleton className="h-28 w-full" />
      <CasinoSkeleton className="h-40 w-full" />
    </div>
  );
}

/**
 * Per-player casino stats tab (admin view) — lookuppable for ANY player. Net-first
 * total + per-game panels, activity, and admin-only signals (anomaly flag, plus
 * any future contract fields). A reload keeps the existing data mounted (no
 * flicker); the first load shows skeletons. Clean forbidden/empty/error states.
 */
export function PlayerCasinoTab({ uuid }: { uuid: string }) {
  const { data, status, error, reload } = usePlayerCasinoStats(uuid);

  if (status === "forbidden") return <CasinoForbidden />;
  if (status === "error" && !data) {
    return (
      <CasinoError
        message={error ?? "Unbekannter Fehler."}
        onRetry={() => void reload()}
      />
    );
  }
  if (!data) return <PlayerCasinoSkeleton />;

  const hasActivity = data.total.plays > 0 || data.perGame.length > 0;
  if (!hasActivity) {
    return <CasinoEmpty label="Dieser Spieler hat keine Casino-Aktivität." />;
  }

  const refreshing = status === "loading";

  return (
    <div
      className={refreshing ? "space-y-6 opacity-60 transition-opacity" : "space-y-6"}
      aria-busy={refreshing}
    >
      <div className="flex items-center justify-end">
        <CasinoRefreshButton
          onRefresh={() => void reload()}
          refreshing={refreshing}
        />
      </div>

      <CasinoStatsPanel title="Gesamt" block={data.total} />

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Aktivität &amp; Admin-Analyse</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">Erste Aktivität</dt>
              <dd className="text-sm font-medium">
                {formatEpochMs(data.total.firstActivityEpochMs)}
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">Letzte Aktivität</dt>
              <dd className="text-sm font-medium">
                {formatEpochMs(data.total.lastActivityEpochMs)}
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">Meistgespielt</dt>
              <dd className="text-sm font-medium">{mostPlayed(data.perGame)}</dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">Anomalie</dt>
              <dd>
                <HelpBadge
                  label={data.anomalyFlag ? "auffällig" : "unauffällig"}
                  variant={data.anomalyFlag ? "destructive" : "secondary"}
                  help={
                    data.anomalyFlag
                      ? "Auffällig: Der Netto-Betrag dieses Spielers überschreitet die konfigurierte Schwelle. Das ist ein Prüf-Hinweis für Support/Moderation – kein Beweis für Fehlverhalten (kann auch eine lange Glücks- oder Pechsträhne sein)."
                      : "Unauffällig: Der Netto-Betrag dieses Spielers liegt innerhalb der konfigurierten Schwelle."
                  }
                />
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {data.perGame.map((g) => (
          <CasinoStatsPanel
            key={g.game}
            title={gameLabel(g.game)}
            block={g.stats}
            game={g}
          />
        ))}
      </div>
    </div>
  );
}
