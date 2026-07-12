"use client";

import { CheckCircle2, PowerOff, Wrench } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { gameLabel } from "@/lib/casino/format";
import type { CasinoStatusResponse } from "@/lib/api/casino-control-types";
import { CasinoStatusBadge } from "@/components/casino-control/casino-status-badge";

type OverallTone = "open" | "partial" | "closed";

interface Overall {
  tone: OverallTone;
  headline: string;
  subline: string;
}

/**
 * Reduce the effective flag state to one unmistakable headline. Global
 * maintenance DOMINATES: when it is on, the whole casino reads "geschlossen"
 * regardless of the per-game flags (which the effective status already masks).
 */
function overall(data: CasinoStatusResponse): Overall {
  if (data.maintenance) {
    return {
      tone: "closed",
      headline: "Casino geschlossen",
      subline:
        "Globaler Wartungsmodus ist aktiv – alle Spiele sind gesperrt, unabhängig von den einzelnen Spiel-Flags.",
    };
  }
  const closed = data.games.filter((g) => g.status !== "AVAILABLE");
  if (closed.length === 0) {
    return {
      tone: "open",
      headline: "Casino geöffnet",
      subline: "Alle Spiele sind verfügbar.",
    };
  }
  if (closed.length === data.games.length) {
    return {
      tone: "closed",
      headline: "Alle Spiele geschlossen",
      subline: "Kein Spiel ist derzeit verfügbar (ohne globale Wartung).",
    };
  }
  return {
    tone: "partial",
    headline: "Casino teilweise geöffnet",
    subline: `Geschlossen: ${closed.map((g) => gameLabel(g.game)).join(", ")}.`,
  };
}

const HERO: Record<
  OverallTone,
  { ring: string; iconWrap: string; Icon: typeof CheckCircle2 }
> = {
  open: {
    ring: "border-emerald-500/40",
    iconWrap: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    Icon: CheckCircle2,
  },
  partial: {
    ring: "border-amber-500/40",
    iconWrap: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    Icon: Wrench,
  },
  closed: {
    ring: "border-destructive/50",
    iconWrap: "bg-destructive/15 text-destructive",
    Icon: PowerOff,
  },
};

/**
 * The at-a-glance state: one dominant banner (open / partial / closed) plus the
 * per-game effective status. This is the answer to "is the casino open right now?"
 */
export function CasinoStatusOverview({ data }: { data: CasinoStatusResponse }) {
  const o = overall(data);
  const hero = HERO[o.tone];
  const { Icon } = hero;

  return (
    <Card className={cn("border-2 p-5", hero.ring)}>
      <div className="flex items-start gap-4">
        <span
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
            hero.iconWrap,
          )}
          aria-hidden
        >
          <Icon className="h-6 w-6" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">{o.headline}</h2>
          <p className="text-sm text-muted-foreground">{o.subline}</p>
        </div>
      </div>

      {data.games.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t pt-4">
          {data.games.map((g) => (
            <div key={g.game} className="flex items-center gap-2">
              <span className="text-sm font-medium">{gameLabel(g.game)}</span>
              <CasinoStatusBadge status={g.status} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
