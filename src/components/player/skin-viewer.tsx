"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import type { SkinViewer } from "skinview3d";

import { cn } from "@/lib/utils";
import { PlayerAvatar } from "@/components/player-avatar";

interface SkinViewer3DProps {
  uuid: string;
  name: string | null;
  className?: string;
}

/**
 * Skin texture source. minotar serves it with CORS (required for the WebGL
 * texture) AND preserves the second (overlay) layer — unlike some hosts that
 * flatten it.
 */
function skinUrl(nameOrUuid: string): string {
  return `https://minotar.net/skin/${encodeURIComponent(nameOrUuid)}`;
}

const CAPE_PRIORITY = [
  "minecraft",
  "optifine",
  "minecraftcapes",
  "labymod",
  "5zig",
  "tlauncher",
  "skinmc",
];

/** Best-effort cape lookup via api.capes.dev (CORS-enabled). Returns null if none. */
async function resolveCapeUrl(nameOrUuid: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.capes.dev/load/${encodeURIComponent(nameOrUuid)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const data = await res.json();
    for (const key of CAPE_PRIORITY) {
      const cape = data?.[key];
      // imageUrl (/img/<hash>) is the actual PNG cape texture; capeUrl (/get/<hash>)
      // returns JSON metadata, so it must NOT be passed to loadCape.
      if (cape?.exists && (cape.imageUrl || cape.stillImageUrl)) {
        return cape.imageUrl ?? cape.stillImageUrl;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Interactive 3D skin render (drag to rotate). skinview3d is dynamically
 * imported so three.js never runs during SSR. Renders the second (overlay)
 * layer and the player's cape if they have one. While loading we show a
 * spinner; on failure we fall back to a neutral 2D head.
 */
export function SkinViewer3D({ uuid, name, className }: SkinViewer3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let viewer: SkinViewer | undefined;
    let cancelled = false;
    setLoading(true);
    setFailed(false);

    const identity = name ?? uuid;

    (async () => {
      try {
        const skinview3d = await import("skinview3d");
        if (cancelled || !canvasRef.current) return;

        viewer = new skinview3d.SkinViewer({
          canvas: canvasRef.current,
          width: 260,
          height: 340,
        });
        viewer.animation = new skinview3d.IdleAnimation();
        viewer.autoRotate = true;
        viewer.autoRotateSpeed = 0.5;
        viewer.controls.enableZoom = false;
        viewer.controls.enablePan = false;

        await viewer.loadSkin(skinUrl(identity));
        if (cancelled) {
          viewer.dispose();
          return;
        }
        // The skin is up — from here, nothing may flip us back to the fallback.
        setLoading(false);
      } catch {
        if (!cancelled) {
          setFailed(true);
          setLoading(false);
        }
        return;
      }

      // Defensive extras: a failure here must NOT nuke the rendered skin.
      try {
        viewer.playerObject.skin.setOuterLayerVisible(true);
      } catch {
        // ignore
      }
      try {
        const capeUrl = await resolveCapeUrl(identity);
        if (!cancelled && viewer && capeUrl) {
          await viewer.loadCape(capeUrl);
        }
      } catch {
        // no cape / load failed — keep the skin as-is
      }
    })();

    return () => {
      cancelled = true;
      viewer?.dispose();
    };
  }, [uuid, name]);

  if (failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-lg bg-muted/40",
          className,
        )}
      >
        <PlayerAvatar
          name={name}
          className="h-28 w-28 rounded-lg bg-muted text-muted-foreground"
        />
      </div>
    );
  }

  return (
    <div className={cn("relative flex items-center justify-center", className)}>
      {loading && (
        <div className="absolute inset-0 flex animate-pulse items-center justify-center rounded-lg bg-muted/40">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      )}
      <canvas
        ref={canvasRef}
        className={cn(
          "max-w-full transition-opacity duration-300",
          loading ? "opacity-0" : "opacity-100 cursor-grab active:cursor-grabbing",
        )}
        aria-label={name ? `3D-Skin von ${name}` : "3D-Skin"}
      />
    </div>
  );
}
