"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";

import { addRolePermission, removeRolePermission } from "@/lib/api/permission";
import { describeApiError } from "@/lib/api/errors";
import type { RoleResponse } from "@/lib/api/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface RolePermissionsEditorProps {
  role: RoleResponse;
  /** Add/remove return the updated RoleResponse -> lift it up. */
  onRoleUpdated: (role: RoleResponse) => void;
}

/** Manage a role's own permission strings (inline card on the role page). */
export function RolePermissionsEditor({
  role,
  onRoleUpdated,
}: RolePermissionsEditorProps) {
  const [newPermission, setNewPermission] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const permission = newPermission.trim();
    if (!permission) return;
    setError(null);
    setBusy(true);
    try {
      onRoleUpdated(await addRolePermission(role.id, permission));
      setNewPermission("");
    } catch (err) {
      setError(describeApiError(err, "Permission konnte nicht hinzugefügt werden."));
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(permission: string) {
    setError(null);
    setRemoving(permission);
    try {
      onRoleUpdated(await removeRolePermission(role.id, permission));
    } catch (err) {
      setError(describeApiError(err, "Permission konnte nicht entfernt werden."));
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="text-sm font-medium">Eigene Permissions</p>
        <p className="text-sm text-muted-foreground">
          Direkt an dieser Rolle konfigurierte Permissions (ohne geerbte).
          Wildcards erlaubt, z. B. <code>essentials.*</code>.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleAdd} className="flex gap-2">
        <Input
          value={newPermission}
          onChange={(e) => setNewPermission(e.target.value)}
          placeholder="permission.node oder essentials.*"
          disabled={busy}
        />
        <Button type="submit" disabled={busy || !newPermission.trim()}>
          <Plus aria-hidden />
          Hinzufügen
        </Button>
      </form>

      <div className="rounded-md border">
        {role.permissions.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">
            Diese Rolle hat noch keine eigenen Permissions.
          </p>
        ) : (
          <ul className="divide-y">
            {role.permissions.map((permission) => (
              <li
                key={permission}
                className="flex items-center justify-between gap-2 px-3 py-2"
              >
                <code className="break-all text-sm">{permission}</code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRemove(permission)}
                  disabled={removing !== null}
                  aria-label={`${permission} entfernen`}
                >
                  <Trash2
                    className={removing === permission ? "animate-pulse" : undefined}
                    aria-hidden
                  />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
