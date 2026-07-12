"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useServerCasinoStats } from "@/hooks/use-server-casino-stats";
import { CasinoRefreshButton } from "@/components/casino/casino-refresh-button";
import { CasinoSummaryCards } from "@/components/casino/casino-summary-cards";
import { CasinoRtpTable } from "@/components/casino/casino-rtp-table";
import { CasinoPopularity } from "@/components/casino/casino-popularity";
import { CasinoBiggestWins } from "@/components/casino/casino-biggest-wins";
import { CasinoAnomalies } from "@/components/casino/casino-anomalies";
import {
  CasinoEmpty,
  CasinoError,
  CasinoForbidden,
  CasinoSkeleton,
} from "@/components/casino/casino-states";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="space-y-0.5">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

/** First-load placeholder that mirrors the page layout (cards + tables). */
function ServerStatsSkeleton() {
  return (
    <div className="space-y-8" aria-busy aria-label="Casino-Statistiken werden geladen">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <CasinoSkeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent>
              <CasinoSkeleton className="h-8 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3">
          <CasinoSkeleton className="h-5 w-48" />
          <CasinoSkeleton className="h-40 w-full" />
        </div>
      ))}
    </div>
  );
}

export default function CasinoStatsPage() {
  const { data, status, error, reload } = useServerCasinoStats();

  // A reload keeps the existing data mounted (no flicker); only the button spins.
  const refreshing = status === "loading" && data !== null;
  const hasActivity =
    !!data && (data.global.plays > 0 || data.perGame.length > 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Casino</h1>
          <p className="text-sm text-muted-foreground">
            Serverweite Casino-Kennzahlen – Integrität &amp; Wirtschaft.
          </p>
        </div>
        {data && (
          <CasinoRefreshButton
            onRefresh={() => void reload()}
            refreshing={refreshing}
          />
        )}
      </header>

      {status === "forbidden" ? (
        <CasinoForbidden />
      ) : status === "error" && !data ? (
        <CasinoError
          message={error ?? "Unbekannter Fehler."}
          onRetry={() => void reload()}
        />
      ) : !data ? (
        <ServerStatsSkeleton />
      ) : !hasActivity ? (
        <CasinoEmpty label="Noch keine Casino-Aktivität auf dem Server." />
      ) : (
        <div
          className={
            refreshing ? "space-y-8 opacity-60 transition-opacity" : "space-y-8"
          }
          aria-busy={refreshing}
        >
          <CasinoSummaryCards global={data.global} />

          <Section
            title="Realer RTP je Spiel vs. Ziel"
            description="RTP = Anteil der Einsätze, der als Gewinn zurückfließt. Der Indikator zeigt, ob der reale Wert im konfigurierten Toleranzband um den Ziel-RTP liegt."
          >
            <CasinoRtpTable perGame={data.perGame} />
          </Section>

          <Section
            title="Spiel-Popularität"
            description="Volumen, unique Spieler und Plays je Spiel."
          >
            <CasinoPopularity perGame={data.perGame} />
          </Section>

          <Section
            title="Größte Gewinne je Spiel"
            description="Der herausragendste Einzelgewinn je Spiel – serverweit aggregiert."
          >
            <CasinoBiggestWins perGame={data.perGame} />
          </Section>

          <Section
            title="Anomalien"
            description="Spiele, deren realer RTP außerhalb des Toleranzbands liegt – möglich durch geringe Fallzahlen, eine Fehlkonfiguration der Auszahlungsquote oder auffälliges Spielverhalten. Ein Prüf-Hinweis, kein Beweis."
          >
            <CasinoAnomalies perGame={data.perGame} />
          </Section>
        </div>
      )}
    </div>
  );
}
