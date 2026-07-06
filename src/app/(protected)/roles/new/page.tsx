"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Loader2, ShieldX } from "lucide-react";

import { addRoleInheritance, createRole } from "@/lib/api/permission";
import { describeApiError } from "@/lib/api/errors";
import { useRoles } from "@/hooks/use-roles";
import { useAuth } from "@/auth/auth-context";
import { PERMISSION_ROLE_CREATE } from "@/lib/config";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  RoleForm,
  emptyRoleForm,
  formToWriteRequest,
  type RoleFormState,
} from "@/components/roles/role-form";
import { InheritanceEditor } from "@/components/roles/inheritance-editor";
import { DefaultInheritanceWarning } from "@/components/roles/default-inheritance-warning";

export default function NewRolePage() {
  const router = useRouter();
  const { roles, status } = useRoles();
  const { can } = useAuth();
  const canCreate = can(PERMISSION_ROLE_CREATE);

  const [form, setForm] = useState<RoleFormState>(emptyRoleForm);
  const [inheritedIds, setInheritedIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [warningOpen, setWarningOpen] = useState(false);

  const defaultRole = roles.find((r) => r.isDefault) ?? null;

  async function doCreate(parentIds: number[]) {
    setSubmitting(true);
    setError(null);
    try {
      const created = await createRole(formToWriteRequest(form));
      // Inheritance is applied after creation (the create DTO has no parents).
      for (const parentId of parentIds) {
        try {
          await addRoleInheritance(created.id, parentId);
        } catch {
          // Non-fatal: the role exists; surface remaining edges on its page.
        }
      }
      router.push(`/roles/${created.id}`);
    } catch (err) {
      setError(describeApiError(err, "Rolle konnte nicht erstellt werden."));
      setSubmitting(false);
      setWarningOpen(false);
    }
  }

  function handleSubmit() {
    if (!form.name.trim()) {
      setError("Der interne Name (name) ist erforderlich.");
      return;
    }
    const defaultMissing =
      defaultRole && !inheritedIds.includes(defaultRole.id);
    if (defaultMissing) {
      setWarningOpen(true);
      return;
    }
    void doCreate(inheritedIds);
  }

  if (status === "loading") {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Wird geladen …
      </div>
    );
  }

  if (status === "forbidden" || !canCreate) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/roles">
            <ArrowLeft aria-hidden />
            Rollen
          </Link>
        </Button>
        <Alert>
          <ShieldX className="h-4 w-4" />
          <AlertTitle>Keine Berechtigung</AlertTitle>
          <AlertDescription>
            Dir fehlt die Berechtigung <code>permission.role.create</code>, um
            Rollen anzulegen.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/roles">
            <ArrowLeft aria-hidden />
            Rollen
          </Link>
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">Rolle anlegen</h1>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Stammdaten</CardTitle>
          </CardHeader>
          <CardContent>
            <RoleForm value={form} onChange={setForm} disabled={submitting} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vererbung</CardTitle>
          </CardHeader>
          <CardContent>
            <InheritanceEditor
              roles={roles}
              inheritedIds={inheritedIds}
              onAdd={(id) =>
                setInheritedIds((prev) =>
                  prev.includes(id) ? prev : [...prev, id],
                )
              }
              onRemove={(id) =>
                setInheritedIds((prev) => prev.filter((x) => x !== id))
              }
            />
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end gap-2">
        <Button asChild variant="outline" disabled={submitting}>
          <Link href="/roles">Abbrechen</Link>
        </Button>
        <Button onClick={handleSubmit} disabled={submitting}>
          {submitting ? "Erstellen …" : "Rolle erstellen"}
        </Button>
      </div>

      <DefaultInheritanceWarning
        open={warningOpen}
        onOpenChange={setWarningOpen}
        hasDefaultRole={defaultRole !== null}
        defaultInherited={
          defaultRole !== null && inheritedIds.includes(defaultRole.id)
        }
        submitting={submitting}
        onInheritDefault={() => {
          if (defaultRole) {
            setInheritedIds((prev) =>
              prev.includes(defaultRole.id) ? prev : [...prev, defaultRole.id],
            );
          }
        }}
        onProceed={() => void doCreate(inheritedIds)}
      />
    </div>
  );
}
