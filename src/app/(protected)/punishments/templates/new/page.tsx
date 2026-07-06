"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ShieldX } from "lucide-react";

import { createTemplate } from "@/lib/api/punishment";
import { describeApiError } from "@/lib/api/errors";
import { useAuth } from "@/auth/auth-context";
import { PERMISSION_TEMPLATE_CREATE } from "@/lib/config";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  TemplateForm,
  emptyTemplateForm,
  formToWriteRequest,
  validateTemplate,
  type TemplateFormState,
} from "@/components/punishment-templates/template-form";

export default function NewTemplatePage() {
  const router = useRouter();
  const { can } = useAuth();
  const canCreate = can(PERMISSION_TEMPLATE_CREATE);

  const [form, setForm] = useState<TemplateFormState>(emptyTemplateForm);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    const validationError = validateTemplate(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await createTemplate(formToWriteRequest(form, null));
      router.push(`/punishments/templates/${encodeURIComponent(created.id)}`);
    } catch (err) {
      setError(describeApiError(err, "Vorlage konnte nicht erstellt werden."));
      setSubmitting(false);
    }
  }

  if (!canCreate) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/punishments/templates">
            <ArrowLeft aria-hidden />
            Templates
          </Link>
        </Button>
        <Alert>
          <ShieldX className="h-4 w-4" />
          <AlertTitle>Keine Berechtigung</AlertTitle>
          <AlertDescription>
            Dir fehlt die Berechtigung <code>punishment.template.create</code>,
            um Vorlagen anzulegen.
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
            Templates
          </Link>
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">
          Vorlage anlegen
        </h1>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">Stammdaten</CardTitle>
        </CardHeader>
        <CardContent>
          <TemplateForm value={form} onChange={setForm} disabled={submitting} />
        </CardContent>
      </Card>

      <div className="flex max-w-2xl justify-end gap-2">
        <Button asChild variant="outline" disabled={submitting}>
          <Link href="/punishments/templates">Abbrechen</Link>
        </Button>
        <Button onClick={handleSubmit} disabled={submitting}>
          {submitting ? "Erstellen …" : "Vorlage erstellen"}
        </Button>
      </div>
    </div>
  );
}
