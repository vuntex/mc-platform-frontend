import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/use-economy-stream", () => ({ useEconomyStream: () => {} }));
vi.mock("@/lib/api/economy", () => ({ getServerHistory: vi.fn() }));

import EconomyPage from "@/app/(protected)/economy/page";
import { getServerHistory } from "@/lib/api/economy";
import { __resetNameCache, rememberName } from "@/lib/economy/name-cache";
import { __resetCurrencyCache } from "@/lib/economy/currency-cache";
import type { EconomyEventEntry } from "@/lib/api/economy-types";

const mockGet = vi.mocked(getServerHistory);

function e(seq: number, over: Partial<EconomyEventEntry> = {}): EconomyEventEntry {
  return {
    sequenceNo: seq,
    currencyCode: "COINS",
    eventType: "CREDITED",
    amount: 10,
    balanceAfter: 10,
    transactionId: `tx-${seq}`,
    source: "WEB",
    correlationId: null,
    counterpartyUuid: null,
    timestampEpochMilli: 0,
    playerUuid: `p${seq}`,
    playerName: `Player${seq}`,
    ...over,
  };
}

beforeEach(() => {
  __resetNameCache();
  __resetCurrencyCache();
  mockGet.mockReset();
});

describe("EconomyPage (server feed)", () => {
  it("loads newest-first, paginates via before/nextCursor without duplicates", async () => {
    mockGet.mockResolvedValueOnce({
      player: null,
      entries: [e(3), e(2)],
      nextCursor: 2,
    });

    render(<EconomyPage />);

    await waitFor(() =>
      expect(screen.getByText("Player3")).toBeInTheDocument(),
    );
    expect(mockGet).toHaveBeenCalledWith({ limit: 50 });

    // Second page overlaps on seq 2 (must be de-duped) and adds seq 1.
    mockGet.mockResolvedValueOnce({
      player: null,
      entries: [e(2), e(1)],
      nextCursor: null,
    });

    fireEvent.click(screen.getByRole("button", { name: "Mehr laden" }));

    await waitFor(() => expect(screen.getByText("Player1")).toBeInTheDocument());
    expect(mockGet).toHaveBeenLastCalledWith({ before: 2, limit: 50 });
    // seq 2 appears exactly once despite being in both pages.
    expect(screen.getAllByText("Player2")).toHaveLength(1);
  });

  it("shows the transfer counterparty inline (no extra call)", async () => {
    rememberName("cp", "Alex");
    mockGet.mockResolvedValueOnce({
      player: null,
      entries: [
        e(5, {
          eventType: "TRANSFER_OUT",
          counterpartyUuid: "cp",
          playerName: "Steve",
        }),
      ],
      nextCursor: null,
    });

    render(<EconomyPage />);

    await waitFor(() => expect(screen.getByText("Steve")).toBeInTheDocument());
    expect(screen.getByText("Alex")).toBeInTheDocument();
    // getServerHistory called once — the counterparty came from the entry itself.
    expect(mockGet).toHaveBeenCalledTimes(1);
  });
});
