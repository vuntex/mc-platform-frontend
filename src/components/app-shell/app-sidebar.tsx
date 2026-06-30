"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes } from "lucide-react";

import { useAuth } from "@/auth/auth-context";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/components/app-shell/nav-items";

interface AppSidebarProps {
  /** Called after a nav link is clicked — used to close the mobile sheet. */
  onNavigate?: () => void;
}

export function AppSidebar({ onNavigate }: AppSidebarProps) {
  const pathname = usePathname();
  const { can } = useAuth();
  const items = NAV_ITEMS.filter((i) => !i.permission || can(i.permission));

  return (
    <div className="flex h-full flex-col">
      {/* Brand — the signature voxel mark + wordmark. */}
      <div className="flex h-14 items-center gap-2.5 border-b px-5">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-brand-foreground shadow-sm">
          <Boxes className="h-4 w-4" aria-hidden />
        </span>
        <span className="text-sm font-semibold tracking-tight">
          MC Platform
        </span>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Verwaltung
        </p>
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-brand/10 text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {active && (
                <span
                  className="absolute left-0 top-1.5 h-[calc(100%-0.75rem)] w-0.5 rounded-full bg-brand"
                  aria-hidden
                />
              )}
              <Icon
                className={cn("h-4 w-4", active && "text-brand")}
                aria-hidden
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t p-4 text-xs text-muted-foreground">
        Rang- &amp; Rechteverwaltung
      </div>
    </div>
  );
}
