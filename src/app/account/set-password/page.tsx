"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { RedeemForm } from "@/components/redeem-form";
import { FullScreenLoader } from "@/components/full-screen-loader";

function SetPasswordInner() {
  const token = useSearchParams().get("token");
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <RedeemForm
        token={token}
        title="Account einrichten"
        description="Lege ein Passwort für deinen Web-Account fest, um die Verknüpfung abzuschließen."
        submitLabel="Account einrichten"
        successTitle="Account eingerichtet"
        successDescription="Dein Passwort wurde gesetzt. Du kannst dich jetzt anmelden."
      />
    </main>
  );
}

export default function SetPasswordPage() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <SetPasswordInner />
    </Suspense>
  );
}
