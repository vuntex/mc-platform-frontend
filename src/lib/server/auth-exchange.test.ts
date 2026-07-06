import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { exchangeCode } from "@/lib/server/auth-exchange";

const ENDPOINT = "https://backend.test/api/web-auth/token";

function jsonResponse(
  status: number,
  body: unknown,
  setCookies: string[] = [],
): Response {
  const headers = new Headers();
  for (const c of setCookies) headers.append("set-cookie", c);
  headers.set("content-type", "application/json");
  const res = new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers,
  });
  // Node's Headers exposes getSetCookie(); ensure the array form is honored.
  return res;
}

const OK_COOKIE =
  "mcweb_cp_refresh=refresh-abc; Path=/api/web-auth/session; HttpOnly; Secure; SameSite=Strict";

describe("exchangeCode", () => {
  beforeEach(() => {
    process.env.AUTH_BASE_URL = "https://auth.test";
    process.env.CP_BACKEND_ORIGIN = "https://backend.test";
    process.env.CP_CLIENT_ID = "cp";
    process.env.CP_CLIENT_SECRET = "s3cret";
    process.env.CP_REDIRECT_URI = "https://cp.test/auth/callback";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns ok with refresh value + expiry on 200", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        200,
        {
          accessToken: "at",
          accessExpiresAtEpochMilli: 111,
          audience: "staff",
          refreshExpiresAtEpochMilli: 999,
        },
        [OK_COOKIE],
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await exchangeCode("code-1");

    expect(result).toEqual({
      ok: true,
      refreshValue: "refresh-abc",
      refreshExpiresAtEpochMilli: 999,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      expect.objectContaining({ method: "POST" }),
    );
    const init = fetchMock.mock.calls[0][1];
    expect(JSON.parse(init.body)).toEqual({
      code: "code-1",
      clientId: "cp",
      clientSecret: "s3cret",
    });
  });

  it("maps 403 to staff_gate", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(403, {})));
    expect(await exchangeCode("c")).toEqual({
      ok: false,
      reason: "staff_gate",
    });
  });

  it("maps 410 to invalid_code", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(410, {})));
    expect(await exchangeCode("c")).toEqual({
      ok: false,
      reason: "invalid_code",
    });
  });

  it("maps 401 to client_invalid", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, {})));
    expect(await exchangeCode("c")).toEqual({
      ok: false,
      reason: "client_invalid",
    });
  });

  it("maps other non-ok statuses to error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(500, {})));
    expect(await exchangeCode("c")).toEqual({ ok: false, reason: "error" });
  });

  it("fails safe when 200 lacks the refresh cookie", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(200, { refreshExpiresAtEpochMilli: 999 }, []),
      ),
    );
    expect(await exchangeCode("c")).toEqual({ ok: false, reason: "error" });
  });

  it("returns error on transport failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down")),
    );
    expect(await exchangeCode("c")).toEqual({ ok: false, reason: "error" });
  });
});
