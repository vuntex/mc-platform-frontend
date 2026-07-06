import { api, refreshSession } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { REFRESH_CSRF_HEADER, REFRESH_CSRF_VALUE } from "@/lib/config";
import type {
  LoginRequest,
  MeResponse,
  RedeemRequest,
  AccessTokenResponse,
} from "@/lib/api/types";
import { clearAccessToken, setAccessToken } from "@/lib/api/token-store";

/**
 * Auth service layer. Thin, typed wrappers over the central axios instance.
 * These are the only functions the UI/AuthContext call — never raw axios.
 */

/**
 * POST /api/web-auth/login. On success the backend sets the httpOnly refresh
 * cookie (needs withCredentials to be stored) and returns the access token,
 * which we put into the in-memory store.
 *
 * A 401 here means "invalid credentials" and must NOT trigger a refresh.
 */
export async function login(
  payload: LoginRequest,
): Promise<AccessTokenResponse> {
  const { data } = await api.post<AccessTokenResponse>(
    API_ENDPOINTS.auth.login,
    payload,
    {
      skipAuthHeader: true,
      skipAuthRefresh: true,
      withCredentials: true, // required so the browser stores Set-Cookie
    },
  );
  setAccessToken(data.accessToken);
  return data;
}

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

/**
 * POST /api/web-auth/redeem — shared by the set-password and reset-password
 * flows. Public (token-authenticated via the body), so no bearer and no refresh.
 */
export async function redeem(payload: RedeemRequest): Promise<void> {
  await api.post(API_ENDPOINTS.auth.redeem, payload, {
    skipAuthHeader: true,
    skipAuthRefresh: true,
  });
}

/** GET /api/web/me — backend-authoritative identity for display. */
export async function fetchMe(): Promise<MeResponse> {
  const { data } = await api.get<MeResponse>(API_ENDPOINTS.web.me);
  return data;
}

/** Re-exported so the AuthContext can run the silent refresh on app start. */
export { refreshSession };
