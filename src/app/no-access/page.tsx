import Link from "next/link";
import { ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Staff-gate rejection screen. Reached when auth. confirmed identity but the
 * backend refused to mint an `aud:"staff"` token (no teamRank). We show a clear
 * "no access" message instead of a broken session — no session state is held
 * here (the exchange never set a CP cookie). The single action restarts sign-in
 * so a user can retry or switch to a staff account.
 */
export default function NoAccessPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle>Kein Zugang zum Control Panel</CardTitle>
          <CardDescription>
            Deine Identität wurde bestätigt, aber dein Konto besitzt keinen
            Team-Rang. Das Control Panel steht nur Staff-Mitgliedern zur
            Verfügung.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center text-sm text-muted-foreground">
          Wenn du glaubst, dass das ein Fehler ist, melde dich mit einem
          Staff-Konto an oder wende dich an ein Team-Mitglied.
        </CardContent>
        <CardFooter className="justify-center">
          <Button asChild>
            <Link href="/login">Mit anderem Konto anmelden</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
