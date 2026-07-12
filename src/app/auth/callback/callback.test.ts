import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ExchangeResult } from "@/lib/server/auth-exchange";

const exchangeCode = vi.fn<(code: string) => Promise<ExchangeResult>>();

vi.mock("@/lib/server/auth-exchange", () => ({
  exchangeCode: (code: string) => exchangeCode(code),
  REFRESH_COOKIE_NAME: "mcweb_cp_refresh",
}));

async function invoke(url: string, cookies: Record<string, string> = {}) {
  const { GET } = await import("@/app/auth/callback/route");
  const request = new NextRequest(url);
  for (const [name, value] of Object.entries(cookies)) {
    request.cookies.set(name, value);
  }
  return GET(request);
}

function location(res: Response): string {
  return new URL(res.headers.get("location") ?? "", "https://cp.test").pathname;
}

describe("GET /auth/callback", () => {
  beforeEach(() => {
    // The callback derives its public redirect origin from CP_REDIRECT_URI.
    vi.stubEnv("CP_REDIRECT_URI", "https://cp.xenoria.test/auth/callback");
  });

  afterEach(() => {
    exchangeCode.mockReset();
    vi.unstubAllEnvs();
  });

  it("redirects a staff_gate result to /no-access with no refresh cookie", async () => {
    exchangeCode.mockResolvedValue({ ok: false, reason: "staff_gate" });

    const res = await invoke("https://cp.test/auth/callback?code=abc");

    expect(location(res)).toBe("/no-access");
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).not.toContain("mcweb_cp_refresh=");
  });

  it("redirects recoverable errors to /login with no refresh cookie", async () => {
    exchangeCode.mockResolvedValue({ ok: false, reason: "invalid_code" });

    const res = await invoke("https://cp.test/auth/callback?code=abc");

    expect(location(res)).toBe("/login");
    expect(res.headers.get("set-cookie") ?? "").not.toContain(
      "mcweb_cp_refresh=",
    );
  });

  it("redirects to /login when the code is missing", async () => {
    const res = await invoke("https://cp.test/auth/callback");
    expect(location(res)).toBe("/login");
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it("sets the refresh cookie and honors the stored return path on success", async () => {
    exchangeCode.mockResolvedValue({
      ok: true,
      refreshValue: "refresh-abc",
      refreshExpiresAtEpochMilli: Date.now() + 60_000,
    });

    const res = await invoke("https://cp.test/auth/callback?code=abc", {
      cp_post_login_redirect: "/roles",
    });

    expect(location(res)).toBe("/roles");
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("mcweb_cp_refresh=refresh-abc");
    expect(setCookie).toContain("Path=/api/web-auth/session");
    expect(setCookie.toLowerCase()).not.toContain("domain=");
  });

  it("falls back to /dashboard when no return path cookie is present", async () => {
    exchangeCode.mockResolvedValue({
      ok: true,
      refreshValue: "refresh-abc",
      refreshExpiresAtEpochMilli: Date.now() + 60_000,
    });

    const res = await invoke("https://cp.test/auth/callback?code=abc");
    expect(location(res)).toBe("/dashboard");
  });
});
