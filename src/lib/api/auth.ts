import { api, refreshSession } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { REFRESH_CSRF_HEADER, REFRESH_CSRF_VALUE } from "@/lib/config";
import type { MeResponse } from "@/lib/api/types";
import { clearAccessToken } from "@/lib/api/token-store";

/**
 * Auth service layer. Thin, typed wrappers over the central axios instance.
 * These are the only functions the UI/AuthContext call — never raw axios.
 *
 * Sign-in is no longer handled here: the CP redirects to auth. and the
 * authorization-code exchange happens server-side in
 * `src/lib/server/auth-exchange.ts` (the BFF). This layer only covers the
 * browser-side session lifecycle (silent refresh, logout) and identity.
 */

/**
 * POST /api/web-auth/session/logout. Best-effort server-side revocation, then
 * always clear the in-memory token regardless of the result.
 */
export async function logout(): Promise<void> {
  try {
    await api.post(API_ENDPOINTS.auth.logout, null, {
      skipAuthHeader: true,
      skipAuthRefresh: true,
      withCredentials: true,
      headers: { [REFRESH_CSRF_HEADER]: REFRESH_CSRF_VALUE },
    });
  } finally {
    clearAccessToken();
  }
}

/** GET /api/web/me — backend-authoritative identity for display. */
export async function fetchMe(): Promise<MeResponse> {
  const { data } = await api.get<MeResponse>(API_ENDPOINTS.web.me);
  return data;
}

/** Re-exported so the AuthContext can run the silent refresh on app start. */
export { refreshSession };
