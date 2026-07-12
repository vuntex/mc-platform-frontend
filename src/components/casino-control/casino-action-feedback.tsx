"use client";

import { CheckCircle2, TriangleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ControlFeedback } from "@/components/casino-control/casino-control-states";

/**
 * Loud, unambiguous confirmation of the LAST command — a kill-switch that does
 * not say clearly whether the action went through is dangerous. Errors get
 * role="alert" (assertive); successes announce politely. Cleared before the next
 * command by the hook.
 */
export function CasinoActionFeedback({ feedback }: { feedback: ControlFeedback }) {
  const isError = feedback.tone === "error";
  return (
    <Alert
      variant={isError ? "destructive" : "success"}
      aria-live={isError ? "assertive" : "polite"}
    >
      {isError ? (
        <TriangleAlert className="h-4 w-4" />
      ) : (
        <CheckCircle2 className="h-4 w-4" />
      )}
      <AlertTitle>{isError ? "Aktion fehlgeschlagen" : "Erledigt"}</AlertTitle>
      <AlertDescription>{feedback.message}</AlertDescription>
    </Alert>
  );
}
