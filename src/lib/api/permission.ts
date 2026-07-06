import { api } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  GrantPermissionWriteRequest,
  GrantRoleWriteRequest,
  PermissionCatalogResponse,
  PlayerPermissionsResponse,
  PlayerStatsResponse,
  PlayerSummary,
  RecentPlayerSummary,
  RolePermissionWriteRequest,
  RoleResponse,
  RoleWriteRequest,
} from "@/lib/api/types";

/**
 * Rank/permission service. Thin typed wrappers over the ONE axios instance from
 * Slice 1 — the bearer token, single-flight refresh and 401 handling all happen
 * there. We never touch raw axios/URLs and never send actor/issued_by (JWT-only).
 *
 * Mutations return the updated resource (RoleResponse / PlayerPermissionsResponse)
 * so callers update local state directly instead of refetching.
 */

/* --- catalog ----------------------------------------------------------- */

/** GET the grouped, described catalog of all assignable web permissions. */
export async function getPermissionCatalog(): Promise<PermissionCatalogResponse> {
  const { data } = await api.get<PermissionCatalogResponse>(
    API_ENDPOINTS.permission.catalog,
  );
  return data;
}

/* --- roles ------------------------------------------------------------- */

export async function listRoles(): Promise<RoleResponse[]> {
  const { data } = await api.get<RoleResponse[]>(API_ENDPOINTS.permission.roles);
  return data;
}

export async function getRole(id: number): Promise<RoleResponse> {
  const { data } = await api.get<RoleResponse>(API_ENDPOINTS.permission.role(id));
  return data;
}

export async function createRole(
  body: RoleWriteRequest,
): Promise<RoleResponse> {
  const { data } = await api.post<RoleResponse>(
    API_ENDPOINTS.permission.roles,
    body,
  );
  return data;
}

export async function updateRole(
  id: number,
  body: RoleWriteRequest,
): Promise<RoleResponse> {
  const { data } = await api.put<RoleResponse>(
    API_ENDPOINTS.permission.role(id),
    body,
  );
  return data;
}

export async function deleteRole(id: number): Promise<void> {
  await api.delete(API_ENDPOINTS.permission.role(id));
}

/* --- role permissions -------------------------------------------------- */

export async function addRolePermission(
  id: number,
  permission: string,
): Promise<RoleResponse> {
  const body: RolePermissionWriteRequest = { permission };
  const { data } = await api.post<RoleResponse>(
    API_ENDPOINTS.permission.rolePermissions(id),
    body,
  );
  return data;
}

export async function removeRolePermission(
  id: number,
  permission: string,
): Promise<RoleResponse> {
  const body: RolePermissionWriteRequest = { permission };
  // DELETE with a body — RolePermissionWriteRequest { permission }.
  const { data } = await api.delete<RoleResponse>(
    API_ENDPOINTS.permission.rolePermissions(id),
    { data: body },
  );
  return data;
}

/* --- role inheritance -------------------------------------------------- */

export async function addRoleInheritance(
  id: number,
  parentRoleId: number,
): Promise<RoleResponse> {
  const { data } = await api.post<RoleResponse>(
    API_ENDPOINTS.permission.roleInheritance(id),
    { parentRoleId },
  );
  return data;
}

export async function removeRoleInheritance(
  id: number,
  parentId: number,
): Promise<RoleResponse> {
  const { data } = await api.delete<RoleResponse>(
    API_ENDPOINTS.permission.roleInheritanceParent(id, parentId),
  );
  return data;
}

/* --- player search ----------------------------------------------------- */

export async function searchPlayers(
  name: string,
  limit = 10,
): Promise<PlayerSummary[]> {
  const { data } = await api.get<PlayerSummary[]>(
    API_ENDPOINTS.web.playerSearch,
    { params: { name, limit } },
  );
  return data;
}

/** GET one player's authoritative UUID->name mapping. 404 when the UUID is unknown. */
export async function getPlayer(uuid: string): Promise<PlayerSummary> {
  const { data } = await api.get<PlayerSummary>(API_ENDPOINTS.web.player(uuid));
  return data;
}

/** GET recently-active players (online first, then lastSeen desc). */
export async function getActivePlayers(
  limit = 12,
): Promise<RecentPlayerSummary[]> {
  const { data } = await api.get<RecentPlayerSummary[]>(
    API_ENDPOINTS.web.playersRecent,
    { params: { limit } },
  );
  return data;
}

/** GET top-level player counters for the overview row. */
export async function getPlayerStats(): Promise<PlayerStatsResponse> {
  const { data } = await api.get<PlayerStatsResponse>(
    API_ENDPOINTS.web.playersStats,
  );
  return data;
}

/* --- player grants ----------------------------------------------------- */

export async function getPlayerEffective(
  uuid: string,
): Promise<PlayerPermissionsResponse> {
  const { data } = await api.get<PlayerPermissionsResponse>(
    API_ENDPOINTS.permission.playerEffective(uuid),
  );
  return data;
}

export async function grantRole(
  uuid: string,
  body: GrantRoleWriteRequest,
): Promise<PlayerPermissionsResponse> {
  const { data } = await api.post<PlayerPermissionsResponse>(
    API_ENDPOINTS.permission.playerRoles(uuid),
    body,
  );
  return data;
}

export async function revokeRole(
  uuid: string,
  roleId: number,
  reason: string | null,
): Promise<PlayerPermissionsResponse> {
  const { data } = await api.delete<PlayerPermissionsResponse>(
    API_ENDPOINTS.permission.playerRole(uuid, roleId),
    // reason is an optional query param (not a body).
    reason ? { params: { reason } } : undefined,
  );
  return data;
}

export async function grantPermission(
  uuid: string,
  body: GrantPermissionWriteRequest,
): Promise<PlayerPermissionsResponse> {
  const { data } = await api.post<PlayerPermissionsResponse>(
    API_ENDPOINTS.permission.playerPermissions(uuid),
    body,
  );
  return data;
}

export async function revokePermission(
  uuid: string,
  permission: string,
  reason: string | null,
): Promise<PlayerPermissionsResponse> {
  // DELETE with a body — RevokePermissionWriteRequest { permission, reason }.
  const { data } = await api.delete<PlayerPermissionsResponse>(
    API_ENDPOINTS.permission.playerPermissions(uuid),
    { data: { permission, reason } },
  );
  return data;
}
