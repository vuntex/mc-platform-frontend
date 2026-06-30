"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Skin-head image source. minotar.net is used instead of mineskin.eu because the
 * latter was unreachable (requests timed out); both serve the head incl. the helm
 * overlay. Swap this one line to change provider.
 */
function headUrl(name: string): string {
  return `https://minotar.net/helm/${encodeURIComponent(name)}/64.png`;
}

interface PlayerAvatarProps {
  /** Minecraft name; the skin head is fetched by name. Null -> initial fallback. */
  name: string | null;
  /** Size + shape utilities, e.g. "h-7 w-7 rounded-full". */
  className?: string;
}

/**
 * Player skin head from mineskin.eu, with a graceful fallback to the name's
 * initial when there's no name or the image fails to load.
 */
export function PlayerAvatar({ name, className }: PlayerAvatarProps) {
  const [failed, setFailed] = useState(false);

  // Retry the image when the name changes (e.g. after login resolves).
  useEffect(() => setFailed(false), [name]);

  const initial = (name ?? "?").charAt(0).toUpperCase();
  const showImage = Boolean(name) && !failed;

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden bg-brand text-xs font-semibold text-brand-foreground",
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatar from external API; avoids next/image remote-host config
        <img
          src={headUrl(name as string)}
          alt={`Skin von ${name}`}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        initial
      )}
    </span>
  );
}
