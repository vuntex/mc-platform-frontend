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
    /**
     * POST AdjustChipsRequest -> AdjustChipsResponse (WEB_API.md §8, Slice 014).
     * Manual CHIPS correction (credit/debit) with a mandatory reason; gated
     * backend-side by aud:"staff" + `permission.economy.adjust`. Event-sourced
     * (source='ADMIN:adjustment'); `idempotencyKey` makes a replay a no-op.
     */
    chipAdjustments: (uuid: string) =>
      `/api/web/economy/players/${uuid}/chips/adjustments`,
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
  /**
   * Casino kill-switch / maintenance control (Slice 013). Writes are gated
   * backend-side by aud:"staff" + a per-endpoint node (control / killswitch /
   * audit) — a 403 is a friendly "not allowed" state. `global overrides per-game`:
   * the returned status is EFFECTIVE. Enforcement lives at the play entry, not here.
   * WEB_API.md § Casino Kill-Switch/Wartungsmodus + CASINO_API.md § Kill-switch status.
   */
  casinoControl: {
    /**
     * GET -> CasinoStatusResponse. The read path for the current flag state.
     * PUBLIC (permitAll, no token required); returns the EFFECTIVE availability
     * (global maintenance already overrides per-game). CASINO_API.md § Kill-switch status.
     */
    status: "/api/casino/status",
    /** PUT ToggleGameRequest -> CasinoStatusResponse. {game} ∈ crash|slots (case-insensitive; else 400). */
    toggleGame: (game: string) =>
      `/api/web/casino/control/games/${encodeURIComponent(game)}`,
    /** PUT MaintenanceRequest -> CasinoStatusResponse. maintenance=true closes the WHOLE casino. */
    maintenance: "/api/web/casino/control/maintenance",
    /** POST HardStopRequest -> HardStopResponse. Aborts the running Crash round + refunds active bets; reason MANDATORY (empty -> 400). */
    crashHardStop: "/api/web/casino/control/crash/hard-stop",
    /** GET ?limit= -> AuditEntryResponse[] (newest first; limit 1..200, default 50). */
    audit: "/api/web/casino/control/audit",
  },
  /**
   * Casino config editor (Slice 015). Runtime-editable, versioned casino config
   * (bet-limits, RTP target, crash timing, and the slot math model). Reads gated
   * by `permission.casino.config.view`, writes by `permission.casino.config.edit`
   * (403 = friendly "no permission"). Each scalar carries its own `expectedVersion`
   * (OCC -> 409 `version_conflict`). A slot-model publish runs a synchronous
   * Monte-Carlo RTP simulation (save-time guardrail: 422 `rtp_hard_block` /
   * `rtp_out_of_band` / `simulation_failed`). The acting staff comes from the JWT.
   * WEB_API.md § Casino — Config-Editor.
   */
  casinoConfig: {
    /** GET -> ConfigSnapshotResponse (scalar groups crash|slots|guardrail + active slot model). */
    snapshot: "/api/web/casino/config",
    /** PUT ScalarUpdateRequest -> ScalarUpdateResponse. {group} ∈ crash|slots|guardrail (else 400). */
    scalars: (group: string) =>
      `/api/web/casino/config/scalars/${encodeURIComponent(group)}`,
    /** PUT SlotModelPublishRequest -> ModelPublishResponse. Publishes a new immutable model version. */
    slotsModel: "/api/web/casino/config/slots/model",
    /** GET ?limit= -> AuditEntryResponse[] (newest first; limit 1..200, default 50). */
    audit: "/api/web/casino/config/audit",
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
