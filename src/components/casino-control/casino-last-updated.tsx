"use client";

import { useEffect, useState } from "react";

/** Human "vor Xs / vor X min" phrasing for a freshness age in seconds. */
function ago(seconds: number): string {
  if (seconds < 5) return "gerade eben";
  if (seconds < 60) return `vor ${seconds}s`;
  const mins = Math.floor(seconds / 60);
  return `vor ${mins} min`;
}

/**
 * A quiet "zuletzt aktualisiert …" hint next to the refresh control, so an
 * operator can tell at a glance whether the shown state is fresh — the display
 * self-heals on tab focus, but this makes the freshness explicit meanwhile.
 * Ticks once a second; only this small node re-renders.
 */
export function CasinoLastUpdated({ at }: { at: number | null }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (at === null) return null;
  const seconds = Math.max(0, Math.round((now - at) / 1000));

  return (
    <span className="text-xs text-muted-foreground" aria-live="off">
      zuletzt aktualisiert {ago(seconds)}
    </span>
  );
}
