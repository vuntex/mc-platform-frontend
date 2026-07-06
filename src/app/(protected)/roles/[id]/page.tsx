"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Check, Loader2, ShieldX } from "lucide-react";

import {
  addRoleInheritance,
  removeRoleInheritance,
  updateRole,
} from "@/lib/api/permission";
import { describeApiError } from "@/lib/api/errors";
import { useRoles } from "@/hooks/use-roles";
import { useAuth } from "@/auth/auth-context";
import {
  PERMISSION_ROLE_EDIT,
  PERMISSION_ROLE_EDIT_INHERIT,
} from "@/lib/config";
import type { RoleResponse } from "@/lib/api/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  RoleForm,
  formToWriteRequest,
  roleToForm,
  type RoleFormState,
} from "@/components/roles/role-form";
import { InheritanceEditor } from "@/components/roles/inheritance-editor";

export default function EditRolePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { roles, status } = useRoles();
  const { can } = useAuth();
  const canEdit = can(PERMISSION_ROLE_EDIT);
  const canEditInherit = can(PERMISSION_ROLE_EDIT_INHERIT);

  const [role, setRole] = useState<RoleResponse | null>(null);
  const [form, setForm] = useState<RoleFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Seed local role + form once the list is loaded.
  useEffect(() => {
    if (status !== "ready" || role) return;
    const found = roles.find((r) => r.id === id) ?? null;
    if (found) {
      setRole(found);
      setForm(roleToForm(found));
    }
  }, [status, roles, id, role]);

  async function handleSave() {
    if (!role || !form) return;
    if (!form.name.trim()) {
      setSaveError("Der interne Name (name) ist erforderlich.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateRole(role.id, formToWriteRequest(form));
      setRole(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setSaveError(
        describeApiError(err, "Rolle konnte nicht gespeichert werden."),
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
          Dir fehlt die Berechtigung, um Rollen zu verwalten.
        </AlertDescription>
      </Alert>
    );
  }

  if (!role || !form) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/roles">
            <ArrowLeft aria-hidden />
            Rollen
          </Link>
        </Button>
        <Alert variant="destructive">
          <AlertTitle>Rolle nicht gefunden</AlertTitle>
          <AlertDescription>
            Diese Rolle existiert nicht (mehr).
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
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {role.displayName || role.name}
          </h1>
          {role.isDefault && <Badge variant="secondary">Standard-Rolle</Badge>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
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
            <RoleForm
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

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vererbung</CardTitle>
            </CardHeader>
            <CardContent>
              {role.isDefault ? (
                <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                  Die Standard-Rolle kann selbst keine Rollen erben. Andere
                  Rollen können jedoch von ihr erben.
                </p>
              ) : (
                <InheritanceEditor
                  roles={roles}
                  selfId={role.id}
                  inheritedIds={role.inheritedRoleIds}
                  readOnly={!canEditInherit}
                  onAdd={async (parentId) => {
                    setRole(await addRoleInheritance(role.id, parentId));
                  }}
                  onRemove={async (parentId) => {
                    setRole(await removeRoleInheritance(role.id, parentId));
                  }}
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Permissions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {role.permissions.length === 0
                  ? "Diese Rolle hat noch keine eigenen Permissions."
                  : `${role.permissions.length} eigene Permission(s).`}{" "}
                Verwalte sie im Permission-Katalog.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href={`/roles/catalog?role=${role.id}`}>
                  <BookOpen aria-hidden />
                  {canEdit ? "Permissions verwalten" : "Permissions ansehen"}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
