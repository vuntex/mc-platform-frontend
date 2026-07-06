"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { fetchMe, logout as apiLogout, refreshSession } from "@/lib/api/auth";
import { sanitizeReturnPath } from "@/lib/auth/sign-in";
import { clearAccessToken, subscribe } from "@/lib/api/token-store";
import type { MeResponse } from "@/lib/api/types";
import { hasPermission } from "@/lib/permissions";

/**
 * Auth lifecycle:
 *   "loading"          — silent refresh on app start is still running
 *   "authenticated"    — we hold a valid in-memory access token + identity
 *   "unauthenticated"  — no token (never had one, or refresh failed)
 */
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: AuthStatus;
  isAuthenticated: boolean;
  /** Backend-authoritative identity (display only — authz is always backend-side). */
  me: MeResponse | null;
  /** Best-effort client-side permission check for button gating (UX only). */
  can: (permission: string) => boolean;
  /**
   * Start the central sign-in flow: full-page navigation to the CP `/login`
   * redirector (which stashes the return path and bounces to auth.). No CP
   * login form exists anymore.
   */
  signIn: (returnPath?: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [me, setMe] = useState<MeResponse | null>(null);

  // --- Silent refresh on app start --------------------------------------
  // The access token lives in memory, so it's gone after every reload. The
  // refresh cookie survives, so we try exactly once to mint a fresh token.
  // Until this resolves we stay in "loading" (no login-page flash).
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await refreshSession(); // populates the in-memory token on success
        const profile = await fetchMe();
        if (!cancelled) {
          setMe(profile);
          setStatus("authenticated");
        }
      } catch {
        if (!cancelled) {
          clearAccessToken();
          setMe(null);
          setStatus("unauthenticated");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // --- React to token-store clears triggered outside React --------------
  // e.g. the response interceptor wiping the token after a failed refresh.
  useEffect(() => {
    return subscribe((token) => {
      if (!token) {
        setMe(null);
        setStatus("unauthenticated");
      }
    });
  }, []);

  const signIn = useCallback((returnPath?: string) => {
    // Full-page navigation (not the App Router): `/login` is a Route Handler
    // that 302-redirects to auth. — a client-side transition can't follow it.
    const target =
      typeof window === "undefined"
        ? "/login"
        : sanitizeReturnPath(returnPath ?? window.location.pathname);
    const url = `/login?redirect=${encodeURIComponent(target)}`;
    if (typeof window !== "undefined") {
      window.location.assign(url);
    }
  }, []);

  const logout = useCallback(async () => {
    await apiLogout(); // clears the in-memory token (best-effort server revoke)
    setMe(null);
    setStatus("unauthenticated");
  }, []);

  const can = useCallback(
    (permission: string) => hasPermission(me?.permissions, permission),
    [me],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      isAuthenticated: status === "authenticated",
      me,
      can,
      signIn,
      logout,
    }),
    [status, me, can, signIn, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an <AuthProvider>.");
  }
  return ctx;
}
