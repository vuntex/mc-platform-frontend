"use client";

import Link from "next/link";
import { ArrowLeft, Loader2, RefreshCw, ShieldX } from "lucide-react";

import { usePunishmentTemplates } from "@/hooks/use-punishment-templates";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TemplatesPanel } from "@/components/punishment-templates/templates-panel";

export default function PunishmentTemplatesPage() {
  const { templates, status, error, reload } = usePunishmentTemplates();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/punishments">
            <ArrowLeft aria-hidden />
            Punishments
          </Link>
        </Button>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Templates</h1>
          <p className="text-sm text-muted-foreground">
            Vorlagen für Verwarnungen, Mutes und Bans anlegen und pflegen. Die
            Stufe bestimmt, welches Team-Level sie anwenden darf.
          </p>
        </div>
      </div>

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
            Dir fehlt die Berechtigung <code>punishment.template.read</code>, um
            diesen Bereich zu sehen.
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
        <TemplatesPanel templates={templates} onReload={() => void reload()} />
      )}
    </div>
  );
}
