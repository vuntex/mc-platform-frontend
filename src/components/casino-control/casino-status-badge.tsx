import { cn } from "@/lib/utils";
import type { GameStatus } from "@/lib/api/casino-control-types";
import { statusLabel, statusTone } from "@/lib/casino/control-format";

/**
 * A traffic-light status pill for a game's effective availability. Deliberate,
 * minimal use of a green/amber/red semaphore (tint + foreground, dark-mode-safe)
 * on top of the CP token system — an emergency panel must read its state at a
 * glance, and open/maintenance/closed are the three unambiguous states.
 */
const TONE_CLASS: Record<string, string> = {
  open: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  maintenance: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  closed: "bg-destructive/15 text-destructive",
};

const DOT_CLASS: Record<string, string> = {
  open: "bg-emerald-500",
  maintenance: "bg-amber-500",
  closed: "bg-destructive",
};

export function CasinoStatusBadge({
  status,
  className,
}: {
  status: GameStatus;
  className?: string;
}) {
  const tone = statusTone(status);
  const label = statusLabel(status);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        TONE_CLASS[tone],
        className,
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASS[tone])}
        aria-hidden
      />
      {label}
    </span>
  );
}
