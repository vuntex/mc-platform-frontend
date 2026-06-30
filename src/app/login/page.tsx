"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";

import { useAuth } from "@/auth/auth-context";
import { getStatus, isNetworkError } from "@/lib/api/errors";
import { DEFAULT_AUTHED_ROUTE } from "@/lib/config";
import { FullScreenLoader } from "@/components/full-screen-loader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function LoginPageInner() {
  const { status, isAuthenticated, login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") ?? DEFAULT_AUTHED_ROUTE;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already authenticated (e.g. silent refresh succeeded) -> leave the login page.
  useEffect(() => {
    if (isAuthenticated) {
      router.replace(redirectTo);
    }
  }, [isAuthenticated, router, redirectTo]);

  // Don't flash the form while the boot-time silent refresh is still deciding,
  // or while we're about to redirect an already-authenticated user.
  if (status === "loading" || isAuthenticated) {
    return <FullScreenLoader />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      router.replace(redirectTo);
    } catch (err) {
      setError(mapLoginError(err));
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Anmelden</CardTitle>
          <CardDescription>
            Melde dich mit deinem Minecraft-Namen und deinem Web-Passwort an.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="username">Minecraft-Name</Label>
              <Input
                id="username"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={submitting}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Passwort</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Anmelden …" : "Anmelden"}
            </Button>
          </form>

          {/* Static hint — the backend deliberately can't tell us whether an
              account exists, so we always show this rather than guessing. */}
          <p className="text-center text-sm text-muted-foreground">
            Noch kein Web-Account? Verbinde ihn zuerst im Spiel mit{" "}
            <code className="rounded bg-muted px-1 py-0.5">/web link</code>.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

export default function LoginPage() {
  // useSearchParams requires a Suspense boundary in the App Router.
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <LoginPageInner />
    </Suspense>
  );
}

/**
 * The backend returns an identical 401 (web_auth_invalid_credentials) for wrong
 * password, unknown name, AND "no web_account yet" — by design. So we show ONE
 * unified message and never claim to know which case it was.
 */
function mapLoginError(err: unknown): string {
  if (isNetworkError(err)) {
    return "Der Server ist nicht erreichbar. Bitte versuche es später erneut.";
  }
  if (getStatus(err) === 401) {
    return "Minecraft-Name oder Passwort ist falsch.";
  }
  return "Anmeldung fehlgeschlagen. Bitte versuche es erneut.";
}
