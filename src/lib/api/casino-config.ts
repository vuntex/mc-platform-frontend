import { api } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  ConfigAuditEntryResponse,
  ConfigGroup,
  ConfigSnapshotResponse,
  ModelPublishResponse,
  ScalarUpdateRequest,
  ScalarUpdateResponse,
  SlotModelPublishRequest,
} from "@/lib/api/casino-config-types";

/**
 * Casino config-editor service — thin, typed wrappers over the ONE central axios
 * instance (bearer + single-flight refresh live there). Components/hooks call
 * these, never raw axios. Pure operation/display: the backend is authoritative for
 * validation, the RTP simulation, optimistic concurrency, and permissions.
 */

/** GET the full config snapshot (scalar groups + active slot model + versions). */
export async function getConfigSnapshot(): Promise<ConfigSnapshotResponse> {
  const { data } = await api.get<ConfigSnapshotResponse>(
    API_ENDPOINTS.casinoConfig.snapshot,
  );
  return data;
}

/**
 * PUT a group's scalar changes. Each change carries its `expectedVersion` (OCC);
 * a mismatch is 409 `version_conflict`. `force`/`reason` matter only when a change
 * moves the RTP out of band (crash `house_edge_bps`). Path segment is lowercased
 * per the contract (crash|slots|guardrail; case-insensitive).
 */
export async function updateScalars(
  group: ConfigGroup,
  req: ScalarUpdateRequest,
): Promise<ScalarUpdateResponse> {
  const { data } = await api.put<ScalarUpdateResponse>(
    API_ENDPOINTS.casinoConfig.scalars(group.toLowerCase()),
    req,
  );
  return data;
}

/**
 * PUT a new slot math model. Runs a synchronous Monte-Carlo RTP simulation
 * server-side (the guardrail): success returns the computed RTP + verdict; an
 * out-of-band/hard-block/timeout is a 422. A success creates a new immutable model
 * version and flips `casino.slots.model_version`.
 */
export async function publishSlotModel(
  req: SlotModelPublishRequest,
): Promise<ModelPublishResponse> {
  const { data } = await api.put<ModelPublishResponse>(
    API_ENDPOINTS.casinoConfig.slotsModel,
    req,
  );
  return data;
}

/**
 * GET the config change history (newest first). Limit-only paging (1..200); no
 * cursor/keyset. Gated backend-side by `permission.casino.config.view`.
 */
export async function getConfigAudit(
  limit: number,
): Promise<ConfigAuditEntryResponse[]> {
  const { data } = await api.get<ConfigAuditEntryResponse[]>(
    API_ENDPOINTS.casinoConfig.audit,
    { params: { limit } },
  );
  return data;
}
