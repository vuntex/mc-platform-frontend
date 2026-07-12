/**
 * Single source of truth for backend API paths — the frontend pendant to the
 * backend's EndpointDescriptors. Components and services NEVER inline URL
 * strings; they import from here. Paths are relative to NEXT_PUBLIC_API_BASE_URL.
 */
export const API_ENDPOINTS = {
  /** Web-auth bridge + session lifecycle. */
  auth: {
    // NOTE: sign-in uses the server-side authorization-code exchange
    // `POST /api/web-auth/token`, called only from src/lib/server/auth-exchange.ts
    // (the BFF) — NOT a browser endpoint, so it is intentionally not listed here.
    /** POST (cookie + X-Refresh) -> AccessTokenResponse (+ rotated cookie). */
    refresh: "/api/web-auth/session/refresh",
    /** POST (cookie + X-Refresh) -> 204 (clears cookie; idempotent). */
    logout: "/api/web-auth/session/logout",
  },
  /** Authenticated web endpoints (bearer token). */
  web: {
    /** GET -> { uuid, name, permissions } — identity + own permission nodes. */
    me: "/api/web/me",
    /** GET ?name=&limit= -> PlayerSummary[]. Empty result (200 []) is normal. */
    playerSearch: "/api/web/players/search",
    /** GET -> PlayerSummary. Authoritative uuid->name; 404 player_not_found when unknown. */
    player: (uuid: string) => `/api/web/players/${uuid}`,
    /** GET ?limit= -> RecentPlayerSummary[]. Online first, then lastSeen desc (gated by permission.read). */
    playersRecent: "/api/web/players/recent",
    /** GET -> PlayerStatsResponse. Top-level counters (gated by permission.read). */
    playersStats: "/api/web/players/stats",
  },
  /**
   * Rank/permission management surface (Slice 2). Read gated by `permission.read`,
   * writes gated backend-side by granular `permission.*` -> a 403 is a friendly
   * "not allowed" state, not a load error. The acting admin comes from the JWT.
   */
  permission: {
    /** GET -> PermissionCatalogResponse. Grouped, described web permissions (gated by permission.read). */
    catalog: "/api/web/permission/catalog",
    /** GET -> RoleResponse[]. */
    roles: "/api/web/permission/roles",
    /** GET/PUT/DELETE one role. */
    role: (id: number | string) => `/api/web/permission/roles/${id}`,
    /** GET (list) / POST (add) / DELETE (remove, body {permission}) -> RoleResponse. */
    rolePermissions: (id: number | string) =>
      `/api/web/permission/roles/${id}/permissions`,
    /** GET (direct parent ids) / POST (add, body {parentRoleId}) -> RoleResponse. */
    roleInheritance: (id: number | string) =>
      `/api/web/permission/roles/${id}/inheritance`,
    /** DELETE one inheritance edge (parentId in path) -> RoleResponse. */
    roleInheritanceParent: (id: number | string, parentId: number | string) =>
      `/api/web/permission/roles/${id}/inheritance/${parentId}`,
    /** GET -> PlayerPermissionsResponse. */
    playerEffective: (uuid: string) =>
      `/api/web/permission/players/${uuid}/effective`,
    /** POST (grant role, body GrantRoleWriteRequest) -> PlayerPermissionsResponse. */
    playerRoles: (uuid: string) =>
      `/api/web/permission/players/${uuid}/roles`,
    /** DELETE ?reason= (revoke role; roleId in path) -> PlayerPermissionsResponse. */
    playerRole: (uuid: string, roleId: number | string) =>
      `/api/web/permission/players/${uuid}/roles/${roleId}`,
    /** POST (grant) / DELETE (revoke, body {permission, reason}) -> PlayerPermissionsResponse. */
    playerPermissions: (uuid: string) =>
      `/api/web/permission/players/${uuid}/permissions`,
  },
  /**
   * Punishment-template management surface. Read gated by `punishment.template.read`,
   * writes by granular `punishment.template.*` (403 = friendly "not allowed"). Edit
   * and delete carry `?expectedVersion=` (optimistic locking); delete is a soft-delete.
   */
  punishment: {
    /** GET (list incl. inactive) / POST (create) -> PunishmentTemplateAdminResponse[]. */
    templates: "/api/web/punishment/templates",
    /** GET / PUT one template (by UUID id); DELETE ?expectedVersion= (soft-delete). */
    template: (id: string) =>
      `/api/web/punishment/templates/${encodeURIComponent(id)}`,
  },
  /**
   * Read-only web economy surface (Slice: 001-frontend-economy). All gated by
   * `permission.economy.read` (403 = friendly "no permission" state). Money is
   * BIGINT in the currency's smallest unit — format via formatAmount.
   */
  economy: {
    /** GET -> PlayerBalancesResponse. Unknown player -> 200 empty list. */
    playerBalances: (uuid: string) =>
      `/api/web/economy/players/${uuid}/balances`,
    /** GET ?currency&type&before&limit -> EconomyHistoryResponse (player set). */
    playerHistory: (uuid: string) =>
      `/api/web/economy/players/${uuid}/history`,
    /** GET ?currency&type&source&before&limit -> EconomyHistoryResponse (player null). */
    history: "/api/web/economy/history",
    /** GET -> TransactionDetailResponse. Unknown id -> 404 economy_transaction_not_found. */
    transaction: (id: string) => `/api/web/economy/transactions/${id}`,
    /** GET (SSE, ?player=) -> stream of BalanceStreamEvent frames. Bearer via fetch-SSE. */
    stream: "/api/web/economy/stream",
  },
  /**
   * Read-only STATS-1 admin casino-stats surface (Slice: 003-admin-casino-stats).
   * All gated by aud:"staff" + `permission.casino.stats` (403 = friendly "no
   * permission" state). Money/counters BIGINT; RTP/hit-rate in bps; multipliers in
   * hundredths; times epochMs; null = not computable. WEB_API.md § Casino-Stats (Admin).
   */
  casino: {
    /** GET -> ServerCasinoStatsResponse (server-wide aggregate). */
    server: "/api/web/casino/stats/server",
    /** GET -> AdminPlayerCasinoStatsResponse. No-activity player -> 200 zeroes, not 404. */
    playerStats: (uuid: string) => `/api/web/casino/stats/players/${uuid}`,
    /** POST -> RebuildResultResponse. OUT OF SCOPE (maintenance replay); not surfaced. */
    rebuild: "/api/web/casino/stats/rebuild",
  },
} as const;

/**
 * Session endpoints that authenticate via the httpOnly refresh cookie instead
 * of the bearer token. These need `withCredentials: true` and the X-Refresh
 * guard header — and must NOT receive the Authorization bearer.
 */
export const SESSION_CSRF_PATHS: readonly string[] = [
  API_ENDPOINTS.auth.refresh,
  API_ENDPOINTS.auth.logout,
];
