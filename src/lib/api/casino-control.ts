import { api } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AuditEntryResponse,
  CasinoStatusResponse,
  HardStopRequest,
  HardStopResponse,
  MaintenanceRequest,
  ToggleGameRequest,
} from "@/lib/api/casino-control-types";

/**
 * Casino kill-switch / maintenance control service — thin, typed wrappers over
 * the ONE central axios instance (bearer + single-flight refresh live there).
 * Components/hooks call these, never raw axios. This client is pure
 * operation/display; enforcement is backend-authoritative at the play entry.
 */

/**
 * GET the current (effective) flag state. This is the PUBLIC read path
 * (`/api/casino/status`, no token required) — the operator panel reads it to show
 * the state at a glance and after any command. Global maintenance already
 * overrides per-game in the returned `status` values.
 */
export async function getCasinoStatus(): Promise<CasinoStatusResponse> {
  const { data } = await api.get<CasinoStatusResponse>(
    API_ENDPOINTS.casinoControl.status,
  );
  return data;
}

/** PUT one game's enabled flag. Returns the FRESH effective status. */
export async function toggleGame(
  game: string,
  req: ToggleGameRequest,
): Promise<CasinoStatusResponse> {
  const { data } = await api.put<CasinoStatusResponse>(
    API_ENDPOINTS.casinoControl.toggleGame(game),
    req,
  );
  return data;
}

/** PUT the global maintenance flag (true closes the whole casino). Returns fresh status. */
export async function setMaintenance(
  req: MaintenanceRequest,
): Promise<CasinoStatusResponse> {
  const { data } = await api.put<CasinoStatusResponse>(
    API_ENDPOINTS.casinoControl.maintenance,
    req,
  );
  return data;
}

/**
 * POST the Crash hard-stop: aborts the running round and refunds active bets.
 * Reason is mandatory (empty -> 400 reason_required). The game stays disabled
 * afterwards, so callers should re-read the status.
 */
export async function crashHardStop(
  req: HardStopRequest,
): Promise<HardStopResponse> {
  const { data } = await api.post<HardStopResponse>(
    API_ENDPOINTS.casinoControl.crashHardStop,
    req,
  );
  return data;
}

/**
 * GET the toggle/hard-stop history (newest first). Limit-only paging (1..200);
 * there is no cursor/keyset. Gated backend-side by permission.casino.audit.
 */
export async function getCasinoAudit(
  limit: number,
): Promise<AuditEntryResponse[]> {
  const { data } = await api.get<AuditEntryResponse[]>(
    API_ENDPOINTS.casinoControl.audit,
    { params: { limit } },
  );
  return data;
}
