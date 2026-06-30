"use client";

import { useState } from "react";
import { Check, Loader2, TriangleAlert } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface DefaultInheritanceWarningProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A default role exists to inherit. */
  hasDefaultRole: boolean;
  /** The default role is already in the (pending) inheritance selection. */
  defaultInherited: boolean;
  submitting: boolean;
  /** Add the default role to the inheritance selection (no create yet). */
  onInheritDefault: () => void;
  /** Create the role with the current selection. */
  onProceed: () => void;
}

/**
 * Heads-up before creating a role that doesn't inherit the default role.
 * "Standard-Rolle erben" adds it to the selection with a brief animation, then
 * the action collapses into a normal "Rolle erstellen" — creating without it
 * stays possible.
 */
export function DefaultInheritanceWarning({
  open,
  onOpenChange,
  hasDefaultRole,
  defaultInherited,
  submitting,
  onInheritDefault,
  onProceed,
}: DefaultInheritanceWarningProps) {
  const [adding, setAdding] = useState(false);

  function inherit() {
    setAdding(true);
    // Brief delay purely for the "added in the background" feedback.
    setTimeout(() => {
      onInheritDefault();
      setAdding(false);
    }, 600);
  }

  const busy = submitting || adding;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TriangleAlert className="h-5 w-5 text-amber-500" aria-hidden />
            Standard-Rolle nicht geerbt
          </DialogTitle>
          <DialogDescription>
            Diese Rolle erbt die Standard-Rolle nicht. Spieler, die nur diese
            Rolle haben, erhalten dadurch keine Basis-Permissions. Du kannst sie
            trotzdem so erstellen.
          </DialogDescription>
        </DialogHeader>

        {/* Recommended action / status zone */}
        {hasDefaultRole && !defaultInherited && !adding && (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={inherit}
            disabled={submitting}
          >
            <Check aria-hidden />
            Standard-Rolle erben
          </Button>
        )}
        {adding && (
          <div className="flex animate-in fade-in items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Standard-Rolle wird hinzugefügt …
          </div>
        )}
        {!adding && defaultInherited && (
          <div className="flex animate-in fade-in slide-in-from-top-1 items-center gap-2 rounded-md border border-brand/30 bg-brand/10 px-3 py-2 text-sm text-foreground">
            <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden />
            Standard-Rolle wird jetzt geerbt.
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Abbrechen
          </Button>
          <Button type="button" onClick={onProceed} disabled={busy}>
            {submitting
              ? "Erstellen …"
              : defaultInherited
                ? "Rolle erstellen"
                : "Trotzdem erstellen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
