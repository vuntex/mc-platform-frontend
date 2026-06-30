"use client";

import { useState } from "react";

import { deleteRole } from "@/lib/api/permission";
import { describeApiError } from "@/lib/api/errors";
import type { RoleResponse } from "@/lib/api/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface DeleteRoleDialogProps {
  /** The role to delete, or null when closed. */
  role: RoleResponse | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (id: number) => void;
}

export function DeleteRoleDialog({
  role,
  onOpenChange,
  onDeleted,
}: DeleteRoleDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleDelete() {
    if (!role) return;
    setError(null);
    setSubmitting(true);
    try {
      await deleteRole(role.id);
      onDeleted(role.id);
      onOpenChange(false);
    } catch (err) {
      // e.g. 409 "role has active members" — surfaced verbatim from the backend.
      setError(
        describeApiError(err, "Die Rolle konnte nicht gelöscht werden."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={role !== null}
      onOpenChange={(open) => {
        if (!open) setError(null);
        onOpenChange(open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rolle löschen</DialogTitle>
          <DialogDescription>
            Soll die Rolle „{role?.displayName || role?.name}" wirklich gelöscht
            werden? Das kann nicht rückgängig gemacht werden.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Abbrechen
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={submitting}
          >
            {submitting ? "Löschen …" : "Endgültig löschen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
