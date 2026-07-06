"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Loader2, ShieldX } from "lucide-react";

import { updateTemplate } from "@/lib/api/punishment";
import { describeApiError } from "@/lib/api/errors";
import { usePunishmentTemplates } from "@/hooks/use-punishment-templates";
import { useAuth } from "@/auth/auth-context";
import { PERMISSION_TEMPLATE_EDIT } from "@/lib/config";
import type { PunishmentTemplateAdminResponse } from "@/lib/api/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TemplateForm,
  formToWriteRequest,
  levelBadgeClass,
  levelLabel,
  templateToForm,
  validateTemplate,
  type TemplateFormState,
} from "@/components/punishment-templates/template-form";

export default function EditTemplatePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { templates, status } = usePunishmentTemplates();
  const { can } = useAuth();
  const canEdit = can(PERMISSION_TEMPLATE_EDIT);

  const [template, setTemplate] =
    useState<PunishmentTemplateAdminResponse | null>(null);
  const [form, setForm] = useState<TemplateFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Seed local template + form once the list is loaded.
  useEffect(() => {
    if (status !== "ready" || template) return;
    const found = templates.find((t) => t.id === id) ?? null;
    if (found) {
      setTemplate(found);
      setForm(templateToForm(found));
    }
  }, [status, templates, id, template]);

  async function handleSave() {
    if (!template || !form) return;
    const validationError = validateTemplate(form);
    if (validationError) {
      setSaveError(validationError);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateTemplate(
        template.id,
        formToWriteRequest(form, template.version),
      );
      setTemplate(updated);
      setForm(templateToForm(updated));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setSaveError(
        describeApiError(err, "Vorlage konnte nicht gespeichert werden."),
      );
    } finally {
      setSaving(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Wird geladen …
      </div>
    );
  }

  if (status === "forbidden") {
    return (
      <Alert>
        <ShieldX className="h-4 w-4" />
        <AlertTitle>Keine Berechtigung</AlertTitle>
        <AlertDescription>
          Dir fehlt die Berechtigung, um Vorlagen zu verwalten.
        </AlertDescription>
      </Alert>
    );
  }

  if (!template || !form) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/punishments/templates">
            <ArrowLeft aria-hidden />
            Template
          </Link>
        </Button>
        <Alert variant="destructive">
          <AlertTitle>Vorlage nicht gefunden</AlertTitle>
          <AlertDescription>
            Diese Vorlage existiert nicht (mehr).
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/punishments/templates">
            <ArrowLeft aria-hidden />
            Template
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {template.name}
          </h1>
          <Badge variant="outline" className={levelBadgeClass(template.level)}>
            {levelLabel(template.level)}
          </Badge>
          {!template.active && <Badge variant="outline">Inaktiv</Badge>}
        </div>
      </div>

      <Card className="max-w-2xl">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Stammdaten</CardTitle>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs text-brand">
              <Check className="h-3.5 w-3.5" aria-hidden />
              Gespeichert
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {saveError && (
            <Alert variant="destructive">
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}
          <TemplateForm
            value={form}
            onChange={setForm}
            disabled={saving || !canEdit}
          />
          {canEdit && (
            <div className="flex justify-end">
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Speichern …" : "Speichern"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
