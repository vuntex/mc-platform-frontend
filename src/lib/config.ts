/**
 * Central runtime config. Nothing about the backend wire is hardcoded in
 * components — it all funnels through here and through `lib/api/endpoints.ts`.
 */

/** Backend origin for browser calls. EMPTY = same-origin `/api` via the reverse
 * proxy (the required production model — see specs/002-cp-central-auth). */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

if (API_BASE_URL && typeof window !== "undefined") {
  // Same-origin (empty) is the intended, secure default: it keeps the refresh
  // cookie first-party and host-only to cp. A non-empty absolute origin means
  // cross-site cookies, which breaks the per-consumer isolation model.
  // eslint-disable-next-line no-console
  console.warn(
    "[config] NEXT_PUBLIC_API_BASE_URL is set to an absolute origin. The CP is designed to call its backend SAME-ORIGIN via /api so the refresh cookie stays first-party to cp. Leave it empty unless you know what you're doing.",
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

/** Backend read gate for the whole /api/web/permission surface (UX gating only). */
export const PERMISSION_READ = "permission.read";

/**
 * Backend read gate for the whole /api/web/economy surface (UX gating only).
 * The backend enforces this single node on every economy endpoint (balances,
 * server/player history, transaction detail, SSE). A richer permission list may
 * arrive later; until then this one node gates both the player tab and the
 * server-wide page.
 */
export const PERMISSION_ECONOMY_READ = "permission.economy.read";

/**
 * Backend gate for the STATS-1 admin casino-stats surface (UX gating only).
 * Enforced backend-side (aud:"staff" + this node) on every /api/web/casino/stats
 * endpoint — a 403 is a friendly "no permission" state, not a load error. This
 * single node gates BOTH the server-wide casino page and the per-player tab, and
 * is independent of permission.economy.read (holding it alone is sufficient;
 * see specs/003-admin-casino-stats).
 */
export const PERMISSION_CASINO_STATS = "permission.casino.stats";

/**
 * Granular write gates for the rank/permission surface (UX button-gating only;
 * the backend enforces these + the authority ceiling, PERMISSION_API.md §1).
 */
export const PERMISSION_ROLE_CREATE = "permission.role.create";
export const PERMISSION_ROLE_EDIT = "permission.role.edit";
export const PERMISSION_ROLE_EDIT_INHERIT = "permission.role.edit.inherit";
export const PERMISSION_ROLE_DELETE = "permission.role.delete";
export const PERMISSION_GRANT_ROLE = "permission.grant.role";
export const PERMISSION_GRANT_PERMISSION = "permission.grant.permission";

/**
 * Punishment-template management gates (UX button/nav gating only; the backend
 * enforces these on every /api/web/punishment/templates call).
 */
export const PERMISSION_TEMPLATE_READ = "punishment.template.read";
export const PERMISSION_TEMPLATE_CREATE = "punishment.template.create";
export const PERMISSION_TEMPLATE_EDIT = "punishment.template.edit";
export const PERMISSION_TEMPLATE_DELETE = "punishment.template.delete";
