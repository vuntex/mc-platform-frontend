"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { RedeemForm } from "@/components/redeem-form";
import { FullScreenLoader } from "@/components/full-screen-loader";

function ResetPasswordInner() {
  const token = useSearchParams().get("token");
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <RedeemForm
        token={token}
        title="Passwort zurücksetzen"
        description="Lege ein neues Passwort für deinen Web-Account fest."
        submitLabel="Passwort zurücksetzen"
        successTitle="Passwort geändert"
        successDescription="Dein neues Passwort ist aktiv. Du kannst dich jetzt anmelden."
      />
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
