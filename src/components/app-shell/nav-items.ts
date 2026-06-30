import {
  LayoutDashboard,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { PERMISSION_READ } from "@/lib/config";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Permission node required to see this item; omit = always visible. */
  permission?: string;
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
];
