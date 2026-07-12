import {
  Coins,
  Dice5,
  FileText,
  Gavel,
  LayoutDashboard,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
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
];
