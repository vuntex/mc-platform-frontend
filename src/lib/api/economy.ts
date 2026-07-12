import { api } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AdjustChipsRequest,
  AdjustChipsResponse,
  EconomyEventType,
  EconomyHistoryResponse,
  PlayerBalancesResponse,
  TransactionDetailResponse,
} from "@/lib/api/economy-types";

/**
 * Economy service — thin, typed wrappers over the ONE central axios instance
 * (bearer + single-flight refresh live there). Components/hooks call these,
 * never raw axios. Mostly read-only; the single write is the staff-gated manual
 * chip adjustment (adjustPlayerChips).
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

/**
 * POST a manual CHIPS adjustment (WEB_API.md §8, Slice 014). Staff-gated
 * backend-side (aud:"staff" + permission.economy.adjust). The `idempotencyKey`
 * in the request makes a retry with the SAME key a no-op replay (no second
 * effect) — the caller must send a fresh key per intended adjustment and reuse
 * it across retries of that same intent. Returns the fresh authoritative
 * balance.
 */
export async function adjustPlayerChips(
  uuid: string,
  req: AdjustChipsRequest,
): Promise<AdjustChipsResponse> {
  const { data } = await api.post<AdjustChipsResponse>(
    API_ENDPOINTS.economy.chipAdjustments(uuid),
    req,
  );
  return data;
}

/**
 * Fresh idempotency key for one intended adjustment. Reused across retries of
 * the same intent so a double-click / network retry cannot double-book; a new
 * intent must call this again. `crypto.randomUUID` is available in the CP's
 * secure (https) browser context; the timestamp fallback keeps tests/SSR safe.
 */
export function newIdempotencyKey(): string {
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `adjust-${uuid}`;
}
