"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import { grantPermission } from "@/lib/api/permission";
import { describeApiError } from "@/lib/api/errors";
import type { PlayerPermissionsResponse } from "@/lib/api/types";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ExpiryField } from "@/components/permissions/expiry-field";

interface GrantPermissionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  playerUuid: string;
  playerName: string;
  /** Direct permissions the player already holds — blocked from re-granting. */
  existingPermissions: string[];
  onGranted: (result: PlayerPermissionsResponse) => void;
}

export function GrantPermissionDialog({
  open,
  onOpenChange,
  playerUuid,
  playerName,
  existingPermissions,
  onGranted,
}: GrantPermissionDialogProps) {
  const [permission, setPermission] = useState("");
  const [expiresInSeconds, setExpiresInSeconds] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const existingSet = useMemo(
    () => new Set(existingPermissions),
    [existingPermissions],
  );
  const alreadyHeld = existingSet.has(permission.trim());

  useEffect(() => {
    if (open) {
      setPermission("");
      setExpiresInSeconds(null);
      setReason("");
      setError(null);
    }
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const node = permission.trim();
    if (!node) {
      setError("Bitte einen Permission-String eingeben.");
      return;
    }
    if (existingSet.has(node)) {
      setError("Diese Permission ist diesem Spieler bereits direkt zugewiesen.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await grantPermission(playerUuid, {
        permission: node,
        expiresInSeconds,
        reason: reason.trim() || null,
      });
      onGranted(result);
      onOpenChange(false);
    } catch (err) {
      setError(describeApiError(err, "Permission konnte nicht gewährt werden."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Permission gewähren</DialogTitle>
          <DialogDescription>
            Eine Direkt-Permission an {playerName} vergeben.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="grant-permission-node">Permission</Label>
            <Input
              id="grant-permission-node"
              value={permission}
              onChange={(e) => setPermission(e.target.value)}
              placeholder="permission.node oder essentials.*"
              disabled={submitting}
              aria-invalid={alreadyHeld}
              className={alreadyHeld ? "border-destructive" : undefined}
            />
            {alreadyHeld && (
              <p className="text-xs text-destructive">
                Bereits direkt zugewiesen — wähle eine andere Permission.
              </p>
            )}
          </div>

          <ExpiryField onChange={setExpiresInSeconds} disabled={submitting} />

          <div className="space-y-2">
            <Label htmlFor="grant-permission-reason">Grund (optional)</Label>
            <Textarea
              id="grant-permission-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting}
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Abbrechen
            </Button>
            <Button type="submit" disabled={submitting || alreadyHeld}>
              {submitting ? "Gewähren …" : "Gewähren"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
