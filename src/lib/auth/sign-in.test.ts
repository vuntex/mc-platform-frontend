import { describe, expect, it } from "vitest";

import { buildAuthSignInUrl, sanitizeReturnPath } from "@/lib/auth/sign-in";

describe("sanitizeReturnPath", () => {
  it("falls back to /dashboard for empty/nullish input", () => {
    expect(sanitizeReturnPath(null)).toBe("/dashboard");
    expect(sanitizeReturnPath(undefined)).toBe("/dashboard");
    expect(sanitizeReturnPath("")).toBe("/dashboard");
    expect(sanitizeReturnPath("   ")).toBe("/dashboard");
  });

  it("keeps safe internal relative paths", () => {
    expect(sanitizeReturnPath("/roles")).toBe("/roles");
    expect(sanitizeReturnPath("/players/abc?tab=grants")).toBe(
      "/players/abc?tab=grants",
    );
    expect(sanitizeReturnPath("  /dashboard  ")).toBe("/dashboard");
  });

  it("rejects open-redirect payloads", () => {
    expect(sanitizeReturnPath("https://evil.test")).toBe("/dashboard");
    expect(sanitizeReturnPath("//evil.test")).toBe("/dashboard");
    expect(sanitizeReturnPath("/\\evil.test")).toBe("/dashboard");
    expect(sanitizeReturnPath("\\evil.test")).toBe("/dashboard");
    expect(sanitizeReturnPath("/%2fevil.test")).toBe("/dashboard");
    expect(sanitizeReturnPath("/%5cevil.test")).toBe("/dashboard");
    expect(sanitizeReturnPath("http://evil.test")).toBe("/dashboard");
    expect(sanitizeReturnPath("javascript:alert(1)")).toBe("/dashboard");
  });
});

describe("buildAuthSignInUrl", () => {
  it("builds an auth. /login URL with clientId and redirectUri", () => {
    const url = buildAuthSignInUrl({
      authBaseUrl: "https://auth.xenoria.test",
      clientId: "cp",
      redirectUri: "https://cp.xenoria.test/auth/callback",
    });
    const parsed = new URL(url);
    expect(parsed.origin).toBe("https://auth.xenoria.test");
    expect(parsed.pathname).toBe("/login");
    expect(parsed.searchParams.get("clientId")).toBe("cp");
    expect(parsed.searchParams.get("redirectUri")).toBe(
      "https://cp.xenoria.test/auth/callback",
    );
  });

  it("strips trailing slashes from the base URL", () => {
    const url = buildAuthSignInUrl({
      authBaseUrl: "https://auth.xenoria.test/",
      clientId: "cp",
      redirectUri: "https://cp.xenoria.test/auth/callback",
    });
    expect(new URL(url).pathname).toBe("/login");
  });
});
