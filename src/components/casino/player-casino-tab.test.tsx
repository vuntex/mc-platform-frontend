import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { PlayerCasinoTab } from "@/components/casino/player-casino-tab";
import type {
  AdminGameStatsBlock,
  AdminPlayerCasinoStatsResponse,
  AdminStatsBlock,
} from "@/lib/api/casino-types";

const getPlayerCasinoStats = vi.fn();
vi.mock("@/lib/api/casino", () => ({
  getPlayerCasinoStats: (uuid: string) => getPlayerCasinoStats(uuid),
}));

function statsBlock(over: Partial<AdminStatsBlock> = {}): AdminStatsBlock {
  return {
    net: -1234,
    handle: 56789,
    totalPayout: 55555,
    plays: 42,
    winningPlays: 15,
    hitRateBps: 3571,
    biggestWin: 3000,
    houseProfit: 1234,
    firstActivityEpochMs: 1_700_000_000_000,
    lastActivityEpochMs: 1_750_000_000_000,
    ...over,
  };
}

function slotsBlock(): AdminGameStatsBlock {
  return {
    game: "SLOTS",
    stats: statsBlock({ net: -222, handle: 333, totalPayout: 111 }),
    realRtpBps: 8500,
    targetRtpBps: 9600,
    toleranceBps: 200,
    rtpDeviationFlagged: true,
    highestCashoutMult: null,
    avgCashoutMult: null,
    bustCount: null,
    bestSpinWin: 9999,
  };
}

beforeEach(() => {
  getPlayerCasinoStats.mockReset();
});

describe("PlayerCasinoTab", () => {
  it("renders the fetched player's net-first totals and per-game numbers", async () => {
    const response: AdminPlayerCasinoStatsResponse = {
      player: "p-uuid",
      total: statsBlock(),
      perGame: [slotsBlock()],
      anomalyFlag: false,
    };
    getPlayerCasinoStats.mockResolvedValue(response);

    render(<PlayerCasinoTab uuid="p-uuid" />);

    // total net (net-first) and total handle, unique to the total block
    expect(await screen.findByText("-1.234")).toBeInTheDocument();
    expect(screen.getByText("56.789")).toBeInTheDocument();
    // per-game (Slots) best line win, unique value
    expect(screen.getByText("9.999")).toBeInTheDocument();
    expect(screen.getByText("Gesamt")).toBeInTheDocument();
    // "Slots" appears as the per-game panel title AND the most-played value.
    expect(screen.getAllByText("Slots").length).toBeGreaterThanOrEqual(1);
    // most-played + admin-only anomaly signal
    expect(screen.getByText("unauffällig")).toBeInTheDocument();
    // it looked up the requested uuid
    expect(getPlayerCasinoStats).toHaveBeenCalledWith("p-uuid");
  });

  it("shows an empty state for a player with no casino activity", async () => {
    getPlayerCasinoStats.mockResolvedValue({
      player: "p-uuid",
      total: statsBlock({ plays: 0, net: 0, handle: 0 }),
      perGame: [],
      anomalyFlag: false,
    } satisfies AdminPlayerCasinoStatsResponse);

    render(<PlayerCasinoTab uuid="p-uuid" />);

    expect(
      await screen.findByText("Dieser Spieler hat keine Casino-Aktivität."),
    ).toBeInTheDocument();
  });
});
