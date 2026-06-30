/**
 * DTOs aligned to the backend wire. Field names match exactly what the Spring
 * service emits/consumes — do not rename without a backend change.
 */

/** POST /api/web-auth/login body. The user types their Minecraft name as `username`. */
export interface LoginRequest {
  username: string;
  password: string;
}

/** Returned by /login and /session/refresh. Refresh token lives ONLY in the cookie. */
export interface TokenPairResponse {
  accessToken: string;
  /** Epoch millis (NOT seconds, NOT a relative expiresIn). */
  accessExpiresAtEpochMilli: number;
  refreshExpiresAtEpochMilli: number;
}

/** POST /api/web-auth/redeem body — shared by set-password & reset-password flows. */
export interface RedeemRequest {
  token: string;
  password: string;
}

/** The caller's highest-weight active role, for self-display. */
export interface PrimaryRole {
  name: string;
  displayName: string;
  /** Adventure-hex colour (&#RRGGBB / <#RRGGBB>); may be null. */
  color: string | null;
  weight: number;
}

/** GET /api/web/me — backend-authoritative identity, used for display only. */
export interface MeResponse {
  uuid: string;
  /** May be null if the player name is not yet known to the backend. */
  name: string | null;
  /**
   * The caller's own permission nodes, for client-side button gating (UX only).
   * "*" means all. Authorization itself is always enforced backend-side (403).
   */
  permissions: string[];
  /**
   * Highest-weight active role, or null if none. Optional so the client keeps
   * working until the backend adds it; rendered automatically once present.
   */
  primaryRole?: PrimaryRole | null;
}

/** Shape of the backend's JSON error body, e.g. { error, message }. */
export interface ApiErrorBody {
  error?: string;
  message?: string;
}

/* ---------------------------------------------------------------------- */
/* Slice 2 — rank/permission management DTOs (exact backend field names).  */
/* ---------------------------------------------------------------------- */

/** A role with its configured permissions (master data). `id` is a numeric long. */
export interface RoleResponse {
  id: number;
  name: string;
  displayName: string;
  /** Adventure-hex colour (&#RRGGBB / <#RRGGBB>); may be null. */
  color: string | null;
  prefix: string | null;
  suffix: string | null;
  tabListColor: string | null;
  /** Opaque, plugin-interpreted icon reference "<type>:<payload>"; may be null. */
  tabListIcon: string | null;
  displayIcon: string | null;
  /** Display priority (higher = more important). Editable number field. */
  weight: number;
  teamRank: boolean;
  active: boolean;
  /** Read-only: never set via the API; the delete action is blocked for these. */
  isDefault: boolean;
  /** The role's OWN configured permissions (not transitively resolved). */
  permissions: string[];
  /** Direct parent role ids whose permissions are inherited (transitive union). */
  inheritedRoleIds: number[];
}

/**
 * Create/update a role. Carries NO actor (from JWT), NO isDefault, NO permissions.
 * Field names/types mirror the backend RoleWriteRequest exactly.
 */
export interface RoleWriteRequest {
  name: string;
  displayName: string;
  color: string | null;
  prefix: string | null;
  suffix: string | null;
  tabListColor: string | null;
  tabListIcon: string | null;
  displayIcon: string | null;
  weight: number;
  teamRank: boolean;
  active: boolean;
}

/** Body for add/remove role permission. */
export interface RolePermissionWriteRequest {
  permission: string;
}

/** Body for adding a role-inheritance edge ({id} inherits from parentRoleId). */
export interface InheritanceWriteRequest {
  parentRoleId: number;
}

/** A player identified for display/selection (UUID + cached MC name). */
export interface PlayerSummary {
  uuid: string;
  name: string;
}

/**
 * One active grant in a player's permission view. `label` is the role NAME for a
 * rank grant, or the permission STRING for a direct grant. `expiresAtEpochMilli`
 * null = permanent. Note: rank grants carry NO roleId — resolve via the role list.
 */
export interface ActiveGrant {
  label: string;
  expiresAtEpochMilli: number | null;
  /** UUID of the admin who issued the grant. */
  issuedBy: string | null;
  /** Resolved player name of the issuer (display); may be null if unknown. */
  issuedByName: string | null;
  reason: string | null;
}

/** Opaque display descriptor — not rendered in this slice. */
export type RoleDisplay = Record<string, unknown>;

/** A player's full permission state. Note: only `player` (UUID), no name. */
export interface PlayerPermissionsResponse {
  player: string;
  roles: ActiveGrant[];
  permissions: ActiveGrant[];
  /** Flattened effective set — read-only, "what this player can actually do". */
  effectivePermissions: string[];
  display: RoleDisplay | null;
}

/** Grant a role to a player. expiresInSeconds null = permanent; actor from JWT. */
export interface GrantRoleWriteRequest {
  roleId: number;
  expiresInSeconds: number | null;
  reason: string | null;
}

/** Grant a direct permission to a player. expiresInSeconds null = permanent. */
export interface GrantPermissionWriteRequest {
  permission: string;
  expiresInSeconds: number | null;
  reason: string | null;
}

/** Revoke a direct permission (DELETE with body). */
export interface RevokePermissionWriteRequest {
  permission: string;
  reason: string | null;
}
