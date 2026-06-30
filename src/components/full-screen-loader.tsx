import { Loader2 } from "lucide-react";

/**
 * Neutral full-viewport pending state. Shown while the silent refresh runs and
 * while a protected route is deciding whether to redirect — so the login page
 * never flashes before bouncing back.
 */
export function FullScreenLoader({ label = "Lädt …" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
      <span className="text-sm">{label}</span>
    </div>
  );
}
