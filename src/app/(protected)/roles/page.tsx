"use client";

import Link from "next/link";
import { BookOpen, Loader2, RefreshCw, ShieldX } from "lucide-react";

import { useRoles } from "@/hooks/use-roles";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RolesPanel } from "@/components/permissions/roles-panel";

export default function RolesPage() {
  const { roles, status, error, reload, remove } = useRoles();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Rollen</h1>
          <p className="text-sm text-muted-foreground">
            Ränge anlegen, ihre Anzeige-Eigenschaften pflegen und Permissions
            verwalten.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/roles/catalog">
            <BookOpen aria-hidden />
            Permission-Katalog
          </Link>
        </Button>
      </header>

      {status === "loading" && (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Wird geladen …
        </div>
      )}

      {status === "forbidden" && (
        <Alert>
          <ShieldX className="h-4 w-4" />
          <AlertTitle>Keine Berechtigung</AlertTitle>
          <AlertDescription>
            Dir fehlt die Berechtigung <code>permission.read</code>, um diesen
            Bereich zu sehen.
          </AlertDescription>
        </Alert>
      )}

      {status === "error" && (
        <Alert variant="destructive">
          <AlertTitle>Fehler beim Laden</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void reload()}>
              <RefreshCw aria-hidden />
              Erneut versuchen
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {status === "ready" && (
        <RolesPanel roles={roles} onRemoveRole={remove} />
      )}
    </div>
  );
}
