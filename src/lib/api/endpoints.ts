/**
 * Single source of truth for backend API paths — the frontend pendant to the
 * backend's EndpointDescriptors. Components and services NEVER inline URL
 * strings; they import from here. Paths are relative to NEXT_PUBLIC_API_BASE_URL.
 */
export const API_ENDPOINTS = {
  /** Web-auth bridge + session lifecycle. */
  auth: {
    /** POST { username, password } -> TokenPairResponse (+ sets mcweb_refresh cookie). */
    login: "/api/web-auth/login",
    /** POST (cookie + X-Refresh) -> TokenPairResponse (+ rotated cookie). */
    refresh: "/api/web-auth/session/refresh",
    /** POST (cookie + X-Refresh) -> 204 (clears cookie; idempotent). */
    logout: "/api/web-auth/session/logout",
    /** POST { token, password } -> 204. Shared by set-password & reset-password. */
    redeem: "/api/web-auth/redeem",
  },
  /** Authenticated web endpoints (bearer token). */
  web: {
    /** GET -> { uuid, name, permissions } — identity + own permission nodes. */
    me: "/api/web/me",
    /** GET ?name=&limit= -> PlayerSummary[]. Empty result (200 []) is normal. */
    playerSearch: "/api/web/players/search",
  },
  /**
   * Rank/permission management surface (Slice 2). Read gated by `permission.read`,
   * writes gated backend-side by granular `permission.*` -> a 403 is a friendly
   * "not allowed" state, not a load error. The acting admin comes from the JWT.
   */
  permission: {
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
