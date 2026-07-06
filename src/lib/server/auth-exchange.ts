import "server-only";

import type {
  AccessTokenResponse,
  TokenExchangeRequest,
} from "@/lib/api/types";
import {
  backendOrigin,
  clientId,
  clientSecret,
} from "@/lib/server/env";

/**
 * Server-side authorization-code exchange (BFF). Trades the single-use code from
 * auth. for a CP-scoped `aud:"staff"` session via `POST /api/web-auth/token`,
 * holding the client secret server-side. NEVER call this from the browser.
 *
 * Returns a discriminated result: on success, the refresh cookie value + its
 * expiry (so the caller can re-emit a first-party, host-only cookie); on
 * failure, a mapped reason the callback turns into the right redirect.
 */
export type ExchangeResult =
  | { ok: true; refreshValue: string; refreshExpiresAtEpochMilli: number }
  | {
      ok: false;
      reason: "staff_gate" | "invalid_code" | "client_invalid" | "error";
    };

const REFRESH_COOKIE_NAME = "mcweb_cp_refresh";

export async function exchangeCode(code: string): Promise<ExchangeResult> {
  const body: TokenExchangeRequest = {
    code,
    clientId: clientId(),
    clientSecret: clientSecret(),
  };

  let res: Response;
  try {
    res = await fetch(`${backendOrigin()}/api/web-auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, reason: "error" };
  }

  if (!res.ok) {
    switch (res.status) {
      case 403:
        return { ok: false, reason: "staff_gate" };
      case 410:
        return { ok: false, reason: "invalid_code" };
      case 401:
        return { ok: false, reason: "client_invalid" };
      default:
        return { ok: false, reason: "error" };
    }
  }

  const refreshValue = extractRefreshCookieValue(res);
  if (!refreshValue) {
    // 200 without the scope cookie is a contract violation — fail safe.
    return { ok: false, reason: "error" };
  }

  let payload: AccessTokenResponse;
  try {
    payload = (await res.json()) as AccessTokenResponse;
  } catch {
    return { ok: false, reason: "error" };
  }

  return {
    ok: true,
    refreshValue,
    refreshExpiresAtEpochMilli: payload.refreshExpiresAtEpochMilli,
  };
}

/** Pull the `mcweb_cp_refresh` value out of the backend response Set-Cookie(s). */
function extractRefreshCookieValue(res: Response): string | null {
  const cookies = readSetCookies(res);
  for (const raw of cookies) {
    const match = raw.match(/^\s*mcweb_cp_refresh=([^;]*)/);
    if (match) return match[1];
  }
  return null;
}

function readSetCookies(res: Response): string[] {
  const headers = res.headers as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }
  const single = res.headers.get("set-cookie");
  return single ? [single] : [];
}

export { REFRESH_COOKIE_NAME };
