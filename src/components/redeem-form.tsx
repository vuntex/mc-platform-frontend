"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";

import { redeem } from "@/lib/api/auth";
import { getApiErrorBody, getStatus, isNetworkError } from "@/lib/api/errors";
import { PASSWORD_MIN_LENGTH } from "@/lib/config";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RedeemFormProps {
  /** Single-use token taken from the ?token= query param. */
  token: string | null;
  title: string;
  description: string;
  submitLabel: string;
  successTitle: string;
  successDescription: string;
}

/**
 * Shared redeem form for /set-password and /reset-password. The two pages only
 * differ in copy — the wire (POST /api/web-auth/redeem { token, password }) is
 * identical. Client validation (min length + match) is comfort only; the
 * authoritative password policy lives in the backend and its errors are shown
 * verbatim where useful.
 */
export function RedeemForm({
  token,
  title,
  description,
  submitLabel,
  successTitle,
  successDescription,
}: RedeemFormProps) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const tokenMissing = !token;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (tokenMissing) {
      setError(
        "Es fehlt ein gültiger Token in der Adresse. Bitte nutze den Link aus dem Spiel erneut.",
      );
      return;
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(
        `Das Passwort muss mindestens ${PASSWORD_MIN_LENGTH} Zeichen lang sein.`,
      );
      return;
    }
    if (password !== confirm) {
      setError("Die beiden Passwörter stimmen nicht überein.");
      return;
    }

    setSubmitting(true);
    try {
      await redeem({ token, password });
      setDone(true);
    } catch (err) {
      setError(mapRedeemError(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden />
            {successTitle}
          </CardTitle>
          <CardDescription>{successDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full">
            <Link href="/login">Zum Login</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {tokenMissing && (
          <Alert variant="destructive" className="mb-4">
            <AlertTitle>Kein Token</AlertTitle>
            <AlertDescription>
              Dieser Link enthält keinen Token. Erzeuge im Spiel einen neuen
              Link mit <code>/web link</code> bzw. <code>/web reset</code>.
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="password">Neues Passwort</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting || tokenMissing}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Passwort bestätigen</Label>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={submitting || tokenMissing}
              required
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={submitting || tokenMissing}
          >
            {submitting ? "Wird gespeichert …" : submitLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

/** Map the backend's redeem error responses to user-facing German messages. */
function mapRedeemError(err: unknown): string {
  if (isNetworkError(err)) {
    return "Der Server ist nicht erreichbar. Bitte versuche es später erneut.";
  }

  const status = getStatus(err);
  const body = getApiErrorBody(err);

  switch (status) {
    case 410: // web_auth_token_invalid
      return "Der Link ist ungültig, abgelaufen oder wurde bereits verwendet. Bitte erzeuge im Spiel einen neuen Link.";
    case 422: // password_invalid — show backend detail if provided
      return (
        body?.message ??
        "Das Passwort erfüllt die Sicherheitsanforderungen nicht. Bitte wähle ein stärkeres Passwort."
      );
    case 409: // web_account_conflict
      return "Dein Account wurde zwischenzeitlich verändert. Bitte erzeuge im Spiel einen neuen Link und versuche es erneut.";
    default:
      return "Das Passwort konnte nicht gespeichert werden. Bitte versuche es erneut.";
  }
}
