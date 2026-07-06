/**
 * DTOs aligned to the backend wire. Field names match exactly what the Spring
 * service emits/consumes — do not rename without a backend change.
 */

/** POST /api/web-auth/login body. The user types their Minecraft name as `username`. */
export interface LoginRequest {
  username: string;
  password: string;
}

/**
 * Returned by the server-side code exchange (`POST /api/web-auth/token`) and by
 * `POST /api/web-auth/session/refresh`. The refresh token lives ONLY in the
 * (host-only, scope-`cp`) cookie — never in the body.
 */
export interface AccessTokenResponse {
  accessToken: string;
  /** Epoch millis (NOT seconds, NOT a relative expiresIn). */
  accessExpiresAtEpochMilli: number;
  /** The token's audience — `"staff"` for the CP. */
  audience: string;
  refreshExpiresAtEpochMilli: number;
}

/**
 * POST /api/web-auth/token body — the server-to-server code exchange performed by
 * the CP's BFF (src/lib/server/auth-exchange.ts). Carries the client secret, so
 * it MUST never be constructed or sent from the browser.
 */
export interface TokenExchangeRequest {
  code: string;
  clientId: string;
  clientSecret: string;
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
 * GET /api/web/players/recent — a recently-active player. Ordered online-first,
 * then by lastSeenEpochMilli descending. `lastSeenEpochMilli` is epoch MILLIS.
 */
export interface RecentPlayerSummary {
  uuid: string;
  name: string;
  online: boolean;
  lastSeenEpochMilli: number;
}

/** GET /api/web/players/stats — top-level player counters for the overview row. */
export interface PlayerStatsResponse {
  totalPlayers: number;
  onlineNow: number;
  newThisWeek: number;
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

/** Display descriptor of the player's primary rank (PERMISSION_API.md §4). */
export interface RoleDisplay {
  displayName: string;
  color: string | null;
  prefix: string | null;
  suffix: string | null;
  tabListColor: string | null;
  tabListIcon: string | null;
  displayIcon: string | null;
}

/** Provenance of a single effective permission (direct vs inherited). */
export interface EffectivePermissionEntry {
  permission: string;
  /** true = configured directly on the player; false = inherited via a role. */
  own: boolean;
  /** Role ids the permission is inherited from (empty for direct grants). */
  inheritedFromRoleIds: number[];
}

/** A player's full permission state. Note: only `player` (UUID), no name. */
export interface PlayerPermissionsResponse {
  player: string;
  roles: ActiveGrant[];
  permissions: ActiveGrant[];
  /** Flattened effective set — read-only, "what this player can actually do". */
  effectivePermissions: string[];
  /** Per-permission provenance (direct/inherited). */
  sources: EffectivePermissionEntry[];
  /** Display of the player's primary rank; null when none resolvable. */
  display: RoleDisplay | null;
}

/* --- permission catalog (grouped, described web permissions) ----------- */

/** One catalog permission: its node key and a human description. */
export interface PermissionCatalogEntry {
  key: string;
  description: string;
}

/** A themed group of catalog permissions. */
export interface PermissionCatalogGroup {
  key: string;
  displayName: string;
  description: string;
  permissions: PermissionCatalogEntry[];
}

/** GET /api/web/permission/catalog — all assignable web permissions, grouped. */
export interface PermissionCatalogResponse {
  groups: PermissionCatalogGroup[];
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

/* ---------------------------------------------------------------------- */
/* Punishment templates — web admin CRUD (exact backend field names).      */
/* ---------------------------------------------------------------------- */

/**
 * A punishment template as the web admin sees it. `id` is the opaque UUID identity;
 * `name` is the display label, `description` an internal staff note. `type` is
 * WARN|MUTE|BAN; `level` is LOW|MEDIUM|HIGH (the tier gating who may apply it).
 * `overridePermission` is null unless it overrides the level gate. `durationMillis`
 * is 0 for WARN and permanent MUTE/BAN. `version` is the optimistic-locking token.
 */
export interface PunishmentTemplateAdminResponse {
  id: string;
  name: string;
  description: string | null;
  type: string;
  defaultReason: string;
  durationMillis: number;
  level: string;
  overridePermission: string | null;
  active: boolean;
  version: number;
  updatedBy: string | null;
  updatedAtEpochMillis: number;
}

/**
 * Create/update a template. No actor field (JWT principal is authoritative) and no
 * id (generated on create, from the path on update). `durationMillis` null for WARN
 * or a permanent MUTE/BAN; `overridePermission` null to gate by level;
 * `expectedVersion` is required on update/delete (optimistic locking).
 */
export interface PunishmentTemplateWriteRequest {
  name: string;
  description: string | null;
  type: string;
  defaultReason: string;
  durationMillis: number | null;
  level: string;
  overridePermission: string | null;
  active: boolean;
  expectedVersion: number | null;
}
