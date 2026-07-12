import { api } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AdminPlayerCasinoStatsResponse,
  ServerCasinoStatsResponse,
} from "@/lib/api/casino-types";

/**
 * Casino admin-stats read service — thin, typed wrappers over the ONE central
 * axios instance (bearer + single-flight refresh live there). Components/hooks
 * call these, never raw axios. Read-only: no write calls (the backend rebuild
 * endpoint is intentionally not surfaced). All gated backend-side by aud:"staff"
 * + permission.casino.stats.
 */

/** GET the server-wide casino aggregate. */
export async function getServerCasinoStats(): Promise<ServerCasinoStatsResponse> {
  const { data } = await api.get<ServerCasinoStatsResponse>(
    API_ENDPOINTS.casino.server,
  );
  return data;
}

/** GET one player's casino stats (admin view). No-activity player -> 200 zeroes. */
export async function getPlayerCasinoStats(
  uuid: string,
): Promise<AdminPlayerCasinoStatsResponse> {
  const { data } = await api.get<AdminPlayerCasinoStatsResponse>(
    API_ENDPOINTS.casino.playerStats(uuid),
  );
  return data;
}
