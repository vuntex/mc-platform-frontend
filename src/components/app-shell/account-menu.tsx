"use client";

import { useState } from "react";
import { Check, Copy, LogOut } from "lucide-react";

import { useAuth } from "@/auth/auth-context";
import { toSwatchHex } from "@/lib/color";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PlayerAvatar } from "@/components/player-avatar";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export function AccountMenu() {
  const { me, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [copied, setCopied] = useState(false);

  const name = me?.name ?? "Unbekannt";
  const primaryRole = me?.primaryRole ?? null;
  const roleColor = toSwatchHex(primaryRole?.color);

  const permissions = me?.permissions ?? [];
  const fullAccess = permissions.includes("*");

  async function copyUuid() {
    if (!me?.uuid) return;
    try {
      await navigator.clipboard.writeText(me.uuid);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable — ignore
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout(); // auth state flips -> protected shell redirects to /login
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-md py-1 pl-1 pr-2 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PlayerAvatar name={me?.name ?? null} className="h-7 w-7 rounded-md" />
          <span className="hidden max-w-[10rem] truncate font-medium sm:inline">
            {name}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-2">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <PlayerAvatar name={me?.name ?? null} className="h-9 w-9 rounded-md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-medium">{name}</p>
              <Badge
                variant={fullAccess ? "default" : "secondary"}
                className="shrink-0"
              >
                {fullAccess ? "Voller Zugriff" : `${permissions.length} Rechte`}
              </Badge>
            </div>
            {primaryRole && (
              <p className="flex items-center gap-1.5 text-xs">
                {roleColor && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: roleColor }}
                    aria-hidden
                  />
                )}
                <span
                  className="truncate font-medium"
                  style={roleColor ? { color: roleColor } : undefined}
                >
                  {primaryRole.displayName}
                </span>
              </p>
            )}
          </div>
        </div>

        {me?.uuid && (
          <button
            type="button"
            onClick={copyUuid}
            className="group mt-1 flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            title="UUID kopieren"
          >
            <span className="truncate font-mono">{me.uuid}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden />
            ) : (
              <Copy
                className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden
              />
            )}
            <span className="sr-only">{copied ? "Kopiert" : "UUID kopieren"}</span>
          </button>
        )}

        <div className="my-1 h-px bg-border" />
        <ThemeToggle />
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          <LogOut aria-hidden />
          {loggingOut ? "Abmelden …" : "Abmelden"}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
