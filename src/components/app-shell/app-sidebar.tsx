"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes } from "lucide-react";

import { useAuth } from "@/auth/auth-context";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, type NavItem } from "@/components/app-shell/nav-items";

interface AppSidebarProps {
  /** Called after a nav link is clicked — used to close the mobile sheet. */
  onNavigate?: () => void;
}

export function AppSidebar({ onNavigate }: AppSidebarProps) {
  const pathname = usePathname();
  const { can } = useAuth();
  // A parent is visible when its own permission passes OR at least one child is
  // visible — so a casino.stats-only holder still sees the Wirtschaft category and
  // the Casino page within it, even without permission.economy.read.
  const isVisible = (item: NavItem): boolean =>
    !item.permission ||
    can(item.permission) ||
    (item.children ?? []).some((c) => !c.permission || can(c.permission));
  const items = NAV_ITEMS.filter(isVisible);

  /**
   * A parent that has children owns only its exact page — its subtree belongs to
   * the children, so it does NOT light up when a child route is open. Leaves
   * (and children) match their whole subtree.
   */
  const isActive = (item: NavItem): boolean => {
    if (pathname === item.href) return true;
    if (item.children?.length) return false;
    return pathname.startsWith(`${item.href}/`);
  };

  const renderLink = (item: NavItem, nested = false) => {
    const active = isActive(item);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group flex items-center gap-2.5 rounded-lg text-sm font-medium outline-none transition-colors",
          "focus-visible:ring-2 focus-visible:ring-brand/40",
          nested ? "px-2.5 py-1.5" : "px-2.5 py-2",
          active
            ? "bg-brand/10 text-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
        )}
      >
        <span
          className={cn(
            "flex items-center justify-center rounded-md transition-colors",
            nested ? "size-6" : "size-7",
            active
              ? "bg-brand/15 text-brand"
              : "text-muted-foreground group-hover:text-foreground",
          )}
          aria-hidden
        >
          <Icon className={nested ? "size-3.5" : "size-4"} />
        </span>
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="flex h-full flex-col">
      {/* Brand — the signature voxel mark + wordmark. */}
      <div className="flex h-14 items-center gap-2.5 border-b px-5">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-brand-foreground shadow-sm">
          <Boxes className="h-4 w-4" aria-hidden />
        </span>
        <span className="text-sm font-semibold tracking-tight">MC Platform</span>
      </div>

      <nav className="flex-1 space-y-0.5 p-3">
        <p className="px-2.5 pb-1 pt-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Verwaltung
        </p>
        {items.map((item) => {
          const children = (item.children ?? []).filter(
            (c) => !c.permission || can(c.permission),
          );
          return (
            <div key={item.href} className="space-y-0.5">
              {renderLink(item)}
              {children.length > 0 && (
                <div className="ml-[1.4rem] space-y-0.5 border-l border-border/60 pl-2">
                  {children.map((child) => renderLink(child, true))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t p-4 text-xs text-muted-foreground">
        Rang- &amp; Rechteverwaltung
      </div>
    </div>
  );
}
