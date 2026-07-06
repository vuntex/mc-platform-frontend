import { api } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  EconomyEventType,
  EconomyHistoryResponse,
  PlayerBalancesResponse,
  TransactionDetailResponse,
} from "@/lib/api/economy-types";

/**
 * Economy read service — thin, typed wrappers over the ONE central axios
 * instance (bearer + single-flight refresh live there). Components/hooks call
 * these, never raw axios. Read-only: no write calls in this slice.
 */

/** Keyset history query. `source` only applies to the server-wide feed. */
export interface HistoryQuery {
  currency?: string;
  type?: EconomyEventType;
  source?: string;
  /** Keyset cursor: return entries with sequenceNo < before. */
  before?: number;
  limit?: number;
}

/** Drop undefined/null/empty values so axios omits them from the query string. */
function cleanParams(q: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === "") continue;
    out[k] = v;
  }
  return out;
}

/** GET all balances for a player. Unknown player -> 200 with empty list. */
export async function getPlayerBalances(
  uuid: string,
): Promise<PlayerBalancesResponse> {
  const { data } = await api.get<PlayerBalancesResponse>(
    API_ENDPOINTS.economy.playerBalances(uuid),
  );
  return data;
}

/** GET a single player's history (web endpoint; no `source` param). */
export async function getPlayerHistory(
  uuid: string,
  q: HistoryQuery = {},
): Promise<EconomyHistoryResponse> {
  const { data } = await api.get<EconomyHistoryResponse>(
    API_ENDPOINTS.economy.playerHistory(uuid),
    {
      params: cleanParams({
        currency: q.currency,
        type: q.type,
        before: q.before,
        limit: q.limit,
      }),
    },
  );
  return data;
}

/** GET the server-wide history (supports the `source` filter). */
export async function getServerHistory(
  q: HistoryQuery = {},
): Promise<EconomyHistoryResponse> {
  const { data } = await api.get<EconomyHistoryResponse>(
    API_ENDPOINTS.economy.history,
    {
      params: cleanParams({
        currency: q.currency,
        type: q.type,
        source: q.source,
        before: q.before,
        limit: q.limit,
      }),
    },
  );
  return data;
}

/** GET a transaction by id. Unknown id -> 404 economy_transaction_not_found. */
export async function getTransaction(
  transactionId: string,
): Promise<TransactionDetailResponse> {
  const { data } = await api.get<TransactionDetailResponse>(
    API_ENDPOINTS.economy.transaction(transactionId),
  );
  return data;
}
