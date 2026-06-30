"use client";

import { useEffect, useState, type FormEvent } from "react";

import { grantRole } from "@/lib/api/permission";
import { describeApiError } from "@/lib/api/errors";
import type { PlayerPermissionsResponse, RoleResponse } from "@/lib/api/types";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExpiryField } from "@/components/permissions/expiry-field";

interface GrantRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  playerUuid: string;
  playerName: string;
  roles: RoleResponse[];
  onGranted: (result: PlayerPermissionsResponse) => void;
}

export function GrantRoleDialog({
  open,
  onOpenChange,
  playerUuid,
  playerName,
  roles,
  onGranted,
}: GrantRoleDialogProps) {
  const [roleId, setRoleId] = useState<string>("");
  const [expiresInSeconds, setExpiresInSeconds] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setRoleId("");
      setExpiresInSeconds(null);
      setReason("");
      setError(null);
    }
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!roleId) {
      setError("Bitte eine Rolle auswählen.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await grantRole(playerUuid, {
        roleId: Number(roleId),
        expiresInSeconds,
        reason: reason.trim() || null,
      });
      onGranted(result);
      onOpenChange(false);
    } catch (err) {
      setError(describeApiError(err, "Rolle konnte nicht gewährt werden."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rolle gewähren</DialogTitle>
          <DialogDescription>
            Eine Rolle an {playerName} vergeben.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Rolle</Label>
            {roles.length === 0 ? (
              <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                Dieser Spieler hat bereits alle verfügbaren Rollen.
              </p>
            ) : (
              <Select
                value={roleId}
                onValueChange={setRoleId}
                disabled={submitting}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Rolle auswählen …" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role.id} value={String(role.id)}>
                      {role.displayName || role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <ExpiryField onChange={setExpiresInSeconds} disabled={submitting} />

          <div className="space-y-2">
            <Label htmlFor="grant-role-reason">Grund (optional)</Label>
            <Textarea
              id="grant-role-reason"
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
            <Button type="submit" disabled={submitting || roles.length === 0}>
              {submitting ? "Gewähren …" : "Gewähren"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
