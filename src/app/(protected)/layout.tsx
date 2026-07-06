"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuth } from "@/auth/auth-context";
import { FullScreenLoader } from "@/components/full-screen-loader";
import { AppShell } from "@/components/app-shell/app-shell";

/**
 * Shell for authenticated areas. Slice 2 (rank management) hangs its UI inside
 * here. The guard is purely client-side over the in-memory token (populated by
 * the silent refresh on app start); real authorization is always backend-side.
 *
 *   loading         -> loader (silent refresh in flight; no flash)
 *   unauthenticated -> full-page bounce to auth. via signIn (loader meanwhile)
 *   authenticated   -> render children
 */
export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { status, signIn } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn(pathname);
    }
  }, [status, signIn, pathname]);

  if (status !== "authenticated") {
    return <FullScreenLoader />;
  }

  return <AppShell>{children}</AppShell>;
}
