"use client";

import Link from "next/link";
import { ArrowRight, KeyRound, Lock, Users } from "lucide-react";

import { useAuth } from "@/auth/auth-context";
import { PERMISSION_READ } from "@/lib/config";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CommandMenu } from "@/components/app-shell/command-menu";

interface EntryCard {
  href: string;
  icon: typeof KeyRound;
  title: string;
  description: string;
  /** Permission node required to see this card; omit = always visible. */
  permission?: string;
}

const ENTRY_CARDS: EntryCard[] = [
  {
    href: "/players",
    icon: Users,
    title: "Spieler",
    description:
      "Einen Spieler suchen und alles zu ihm verwalten — Ränge, Permissions und mehr.",
    permission: PERMISSION_READ,
  },
  {
    href: "/roles",
    icon: KeyRound,
    title: "Rollen",
    description:
      "Ränge anlegen, Anzeige-Eigenschaften pflegen und ihre Permissions verwalten.",
    permission: PERMISSION_READ,
  },
];

export default function OverviewPage() {
  const { me, can } = useAuth();
  const firstName = me?.name ?? null;

  const cards = ENTRY_CARDS.filter((c) => !c.permission || can(c.permission));
  const canManagePermissions = can(PERMISSION_READ);
  const nothingAvailable = !canManagePermissions && cards.length === 0;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Willkommen zurück{firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="text-muted-foreground">
          Dein zentrales Interface, um den gesamten Server zu verwalten.
        </p>
      </header>

      {/* Primary action: find a player (only if the player surface is accessible). */}
      {canManagePermissions && (
        <Card className="border-brand/20 bg-brand/[0.03]">
          <CardHeader>
            <CardTitle className="text-lg">Spieler finden</CardTitle>
            <CardDescription>
              Suche einen Spieler, um seine Ränge und Rechte zu sehen und zu
              ändern.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CommandMenu className="w-full max-w-md" enableShortcut={false} />
          </CardContent>
        </Card>
      )}

      {cards.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="h-full transition-colors group-hover:border-brand/40">
                  <CardHeader>
                    <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-md bg-brand/10 text-brand">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <CardTitle className="flex items-center justify-between text-base">
                      {card.title}
                      <ArrowRight
                        className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                        aria-hidden
                      />
                    </CardTitle>
                    <CardDescription>{card.description}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </section>
      )}

      {nothingAvailable && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
              <Lock className="h-6 w-6" aria-hidden />
            </span>
            <div className="space-y-1.5">
              <p className="font-medium">Keine Bereiche freigeschaltet</p>
              <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                Dir wurden noch keine Verwaltungsbereiche zugewiesen. Wende dich
                an einen Administrator, um Zugriff zu erhalten.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
