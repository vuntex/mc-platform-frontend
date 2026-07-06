import { describe, expect, it } from "vitest";

import { createStalenessGate, makeStreamUrl } from "@/lib/economy/sse-client";
import type { BalanceStreamEvent } from "@/lib/api/economy-types";

function frame(
  over: Partial<BalanceStreamEvent> & Pick<BalanceStreamEvent, "version">,
): BalanceStreamEvent {
  return {
    playerUuid: "p1",
    currencyCode: "COINS",
    eventType: "CREDITED",
    amount: 10,
    balance: 100,
    transactionId: "t1",
    source: "WEB",
    correlationId: null,
    timestampEpochMilli: 0,
    ...over,
  };
}

describe("createStalenessGate", () => {
  it("keeps increasing versions and drops stale/equal ones per (player,currency)", () => {
    const gate = createStalenessGate();
    expect(gate(frame({ version: 1 }))).toBe(true);
    expect(gate(frame({ version: 2 }))).toBe(true);
    expect(gate(frame({ version: 2 }))).toBe(false); // equal = stale
    expect(gate(frame({ version: 1 }))).toBe(false); // older = stale
    expect(gate(frame({ version: 3 }))).toBe(true);
  });

  it("tracks versions independently per key", () => {
    const gate = createStalenessGate();
    expect(gate(frame({ version: 5, currencyCode: "COINS" }))).toBe(true);
    // Different currency -> independent counter, so version 1 is still fresh.
    expect(gate(frame({ version: 1, currencyCode: "GEMS" }))).toBe(true);
    // Different player -> independent too.
    expect(gate(frame({ version: 1, playerUuid: "p2" }))).toBe(true);
  });
});

describe("makeStreamUrl", () => {
  it("appends an encoded player filter when present", () => {
    expect(makeStreamUrl("/api/web/economy/stream")).toContain(
      "/api/web/economy/stream",
    );
    expect(makeStreamUrl("/api/web/economy/stream", "a b")).toContain(
      "?player=a%20b",
    );
  });
});
