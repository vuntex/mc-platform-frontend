import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";

vi.mock("@/lib/api/economy", () => ({ getPlayerBalances: vi.fn() }));

import { getPlayerBalances } from "@/lib/api/economy";
import { usePlayerBalances } from "@/hooks/use-player-balances";
import { __resetCurrencyCache } from "@/lib/economy/currency-cache";
import type { BalanceStreamEvent } from "@/lib/api/economy-types";

const mockGet = vi.mocked(getPlayerBalances);

function frame(
  over: Partial<BalanceStreamEvent> & Pick<BalanceStreamEvent, "version" | "balance">,
): BalanceStreamEvent {
  return {
    playerUuid: "p1",
    currencyCode: "COINS",
    eventType: "CREDITED",
    amount: 10,
    transactionId: "t1",
    source: "WEB",
    correlationId: null,
    timestampEpochMilli: 0,
    ...over,
  };
}

beforeEach(() => {
  __resetCurrencyCache();
  mockGet.mockReset();
});

describe("usePlayerBalances", () => {
  it("loads balances then merges live frames, dropping stale/equal versions", async () => {
    mockGet.mockResolvedValue({
      player: "p1",
      balances: [
        {
          currencyCode: "COINS",
          displayName: "Coins",
          symbol: "$",
          decimalPlaces: 0,
          balance: 100,
        },
      ],
    });

    const { result } = renderHook(() => usePlayerBalances("p1"));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.balances[0].balance).toBe(100);

    act(() => result.current.applyFrame(frame({ version: 5, balance: 150 })));
    expect(result.current.balances[0].balance).toBe(150);

    // equal version = stale -> ignored
    act(() => result.current.applyFrame(frame({ version: 5, balance: 999 })));
    expect(result.current.balances[0].balance).toBe(150);

    // newer version applies
    act(() => result.current.applyFrame(frame({ version: 6, balance: 200 })));
    expect(result.current.balances[0].balance).toBe(200);
  });

  it("ignores frames for a different player", async () => {
    mockGet.mockResolvedValue({ player: "p1", balances: [] });
    const { result } = renderHook(() => usePlayerBalances("p1"));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    act(() =>
      result.current.applyFrame(
        frame({ version: 1, balance: 5, playerUuid: "other" }),
      ),
    );
    expect(result.current.balances).toHaveLength(0);
  });

  it("maps 403 to the forbidden state", async () => {
    mockGet.mockRejectedValue(
      new AxiosError("nope", undefined, undefined, undefined, {
        status: 403,
        data: { error: "permission_denied" },
      } as never),
    );
    const { result } = renderHook(() => usePlayerBalances("p1"));
    await waitFor(() => expect(result.current.status).toBe("forbidden"));
  });
});
