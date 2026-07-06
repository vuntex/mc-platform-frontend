"use client";

import { useState } from "react";

import { deleteTemplate } from "@/lib/api/punishment";
import { describeApiError } from "@/lib/api/errors";
import type { PunishmentTemplateAdminResponse } from "@/lib/api/types";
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

interface DeleteTemplateDialogProps {
  /** The template to deactivate, or null when closed. */
  template: PunishmentTemplateAdminResponse | null;
  onOpenChange: (open: boolean) => void;
  /** Called after a successful soft-delete so the list can refresh. */
  onDeleted: () => void;
}

export function DeleteTemplateDialog({
  template,
  onOpenChange,
  onDeleted,
}: DeleteTemplateDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleDelete() {
    if (!template) return;
    setError(null);
    setSubmitting(true);
    try {
      await deleteTemplate(template.id, template.version);
      onDeleted();
      onOpenChange(false);
    } catch (err) {
      setError(
        describeApiError(err, "Die Vorlage konnte nicht deaktiviert werden."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={template !== null}
      onOpenChange={(open) => {
        if (!open) setError(null);
        onOpenChange(open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Vorlage deaktivieren</DialogTitle>
          <DialogDescription>
            Soll die Vorlage „{template?.name}" deaktiviert werden? Sie verschwindet
            im Plugin aus der Auswahl, bleibt aber erhalten und kann später wieder
            aktiviert werden.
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
            {submitting ? "Deaktivieren …" : "Deaktivieren"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
