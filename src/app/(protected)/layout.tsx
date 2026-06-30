"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuth } from "@/auth/auth-context";
import { LOGIN_ROUTE } from "@/lib/config";
import { FullScreenLoader } from "@/components/full-screen-loader";
import { AppShell } from "@/components/app-shell/app-shell";

/**
 * Shell for authenticated areas. Slice 2 (rank management) hangs its UI inside
 * here. The guard is purely client-side over the in-memory token (populated by
 * the silent refresh on app start); real authorization is always backend-side.
 *
 *   loading         -> loader (silent refresh in flight; no flash)
 *   unauthenticated -> redirect to /login (loader meanwhile; no content flash)
 *   authenticated   -> render children
 */
export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      const redirect = encodeURIComponent(pathname);
      router.replace(`${LOGIN_ROUTE}?redirect=${redirect}`);
    }
  }, [status, router, pathname]);

  if (status !== "authenticated") {
    return <FullScreenLoader />;
  }

  return <AppShell>{children}</AppShell>;
}
