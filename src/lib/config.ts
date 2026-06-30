/**
 * Central runtime config. Nothing about the backend wire is hardcoded in
 * components — it all funnels through here and through `lib/api/endpoints.ts`.
 */

/** Backend origin, e.g. https://api.example.com — from the build-time env. */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

if (!API_BASE_URL && typeof window !== "undefined") {
  // Surfaced loudly in the browser console rather than failing silently with
  // relative-URL requests that 404 in confusing ways.
  // eslint-disable-next-line no-console
  console.warn(
    "[config] NEXT_PUBLIC_API_BASE_URL is not set. API calls will use a relative base and likely fail. Copy .env.example to .env.local.",
  );
}

/**
 * CSRF guard header for the session endpoints (refresh/logout).
 *
 * The backend does NOT compare this value against anything — it only requires
 * the header to be present and non-empty (WebSessionController#requireCsrfHeader).
 * The actual CSRF protection comes from the combination of:
 *   - custom header forcing a CORS preflight (a cross-site <form> cannot set it),
 *   - the backend's strict Origin allow-list, and
 *   - SameSite=Strict on the refresh cookie.
 * So any constant non-empty string is correct here.
 */
export const REFRESH_CSRF_HEADER = "X-Refresh";
export const REFRESH_CSRF_VALUE = "web";

/** Where unauthenticated users are sent. */
export const LOGIN_ROUTE = "/login";
/** Default landing route after a successful login / silent refresh. */
export const DEFAULT_AUTHED_ROUTE = "/dashboard";

/** Client-side comfort validation for redeem forms. Authoritative policy is the backend's. */
export const PASSWORD_MIN_LENGTH = 8;

/** Backend read gate for the whole /api/web/permission surface (UX gating only). */
export const PERMISSION_READ = "permission.read";
