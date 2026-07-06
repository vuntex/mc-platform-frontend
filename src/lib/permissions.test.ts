import { describe, expect, it } from "vitest";

import { canDelegate, hasPermission, isWildcardPermission } from "@/lib/permissions";

describe("hasPermission", () => {
  it("matches exact, wildcard prefix, and global *", () => {
    expect(hasPermission(["a.b"], "a.b")).toBe(true);
    expect(hasPermission(["a.*"], "a.b")).toBe(true);
    expect(hasPermission(["*"], "anything")).toBe(true);
    expect(hasPermission(["a.b"], "a.c")).toBe(false);
    expect(hasPermission([], "a.b")).toBe(false);
  });
});

describe("isWildcardPermission", () => {
  it("detects wildcard nodes", () => {
    expect(isWildcardPermission("*")).toBe(true);
    expect(isWildcardPermission("a.b.*")).toBe(true);
    expect(isWildcardPermission("a.b")).toBe(false);
  });
});

describe("canDelegate", () => {
  it("allows anything when holding *", () => {
    expect(canDelegate(["*"], "a.b")).toBe(true);
    expect(canDelegate(["*"], "a.*")).toBe(true);
    expect(canDelegate(["*"], "*")).toBe(true);
  });
  it("allows a held non-wildcard permission (incl. held via own wildcard)", () => {
    expect(canDelegate(["a.b"], "a.b")).toBe(true);
    expect(canDelegate(["a.*"], "a.b")).toBe(true);
  });
  it("refuses delegating a wildcard unless you hold *", () => {
    expect(canDelegate(["a.*"], "a.*")).toBe(false);
    expect(canDelegate(["a.b"], "a.*")).toBe(false);
  });
  it("refuses permissions you don't hold / empty ownership", () => {
    expect(canDelegate(["a.b"], "c.d")).toBe(false);
    expect(canDelegate([], "a.b")).toBe(false);
    expect(canDelegate(undefined, "a.b")).toBe(false);
  });
});
