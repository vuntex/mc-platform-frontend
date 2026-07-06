import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  __resetNameCache,
  getCachedName,
  rememberName,
  rememberNames,
  resolveDisplayName,
  shortenUuid,
  subscribeNames,
} from "@/lib/economy/name-cache";

const UUID = "f7c1a3e2-0000-0000-0000-000000000001";

beforeEach(() => {
  __resetNameCache();
});

describe("name-cache", () => {
  it("remembers and resolves a name", () => {
    rememberName(UUID, "Steve");
    expect(getCachedName(UUID)).toBe("Steve");
    expect(resolveDisplayName(UUID)).toBe("Steve");
  });

  it("ignores null/blank names", () => {
    rememberName(UUID, null);
    expect(getCachedName(UUID)).toBeUndefined();
  });

  it("falls back to a shortened UUID when unknown", () => {
    expect(resolveDisplayName(UUID)).toBe("f7c1a3e2…0001");
    expect(resolveDisplayName(null)).toBe("—");
  });

  it("bulk-seeds from history-like entries", () => {
    rememberNames([
      { playerUuid: UUID, playerName: "Steve" },
      { playerUuid: "u2", playerName: null },
    ]);
    expect(getCachedName(UUID)).toBe("Steve");
    expect(getCachedName("u2")).toBeUndefined();
  });

  it("notifies subscribers only when something changes", () => {
    const spy = vi.fn();
    const unsub = subscribeNames(spy);
    rememberName(UUID, "Steve");
    rememberName(UUID, "Steve"); // no change -> no extra notify
    unsub();
    rememberName(UUID, "Alex"); // after unsub -> not counted
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("shortenUuid leaves short strings alone", () => {
    expect(shortenUuid("abc")).toBe("abc");
  });
});
