import {
  Coins,
  Dice5,
  FileText,
  Gavel,
  LayoutDashboard,
  ShieldCheck,
  Siren,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  PERMISSION_CASINO_CONFIG_VIEW,
  PERMISSION_CASINO_CONTROL,
  PERMISSION_CASINO_STATS,
  PERMISSION_ECONOMY_READ,
  PERMISSION_READ,
  PERMISSION_TEMPLATE_READ,
} from "@/lib/config";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Permission node required to see this item; omit = always visible. */
  permission?: string;
  /** Optional sub-items rendered indented under this one. */
  children?: NavItem[];
}

/** Primary navigation for the protected app shell. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Übersicht", icon: LayoutDashboard },
  { href: "/players", label: "Spieler", icon: Users, permission: PERMISSION_READ },
  {
    href: "/roles",
    label: "Rollen",
    icon: ShieldCheck,
    permission: PERMISSION_READ,
  },
  {
    href: "/punishments",
    label: "Punishments",
    icon: Gavel,
    permission: PERMISSION_TEMPLATE_READ,
    children: [
      {
        href: "/punishments/templates",
        label: "Templates",
        icon: FileText,
        permission: PERMISSION_TEMPLATE_READ,
      },
    ],
  },
  {
    href: "/economy",
    label: "Wirtschaft",
    icon: Coins,
    permission: PERMISSION_ECONOMY_READ,
    children: [
      {
        href: "/economy/casino",
        label: "Casino",
        icon: Dice5,
        // Gated by the casino node ALONE — holding it is sufficient to reach this
        // page even without permission.economy.read (see app-sidebar parent rule).
        permission: PERMISSION_CASINO_STATS,
      },
    ],
  },
  {
    // Emergency casino kill-switch / maintenance — a top-level, one-click-reachable
    // staff surface (gated by the toggle node; hard-stop + history are gated
    // further inside). Intentionally NOT nested, so closing is never menus deep.
    href: "/casino-control",
    label: "Notschalter",
    icon: Siren,
    permission: PERMISSION_CASINO_CONTROL,
  },
  {
    // Casino config editor — a casino operational tool, placed next to the
    // kill-switch (both close/tune the casino without a redeploy). Gated by the
    // view node; editing is gated further by the edit node inside the page.
    href: "/casino-config",
    label: "Konfiguration",
    icon: SlidersHorizontal,
    permission: PERMISSION_CASINO_CONFIG_VIEW,
  },
];
