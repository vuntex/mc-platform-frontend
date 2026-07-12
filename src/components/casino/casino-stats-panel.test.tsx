import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { CasinoStatsPanel } from "@/components/casino/casino-stats-panel";
import type {
  AdminGameStatsBlock,
  AdminStatsBlock,
} from "@/lib/api/casino-types";

function statsBlock(over: Partial<AdminStatsBlock> = {}): AdminStatsBlock {
  return {
    net: -100,
    handle: 1000,
    totalPayout: 900,
    plays: 20,
    winningPlays: 8,
    hitRateBps: 4000,
    biggestWin: 500,
    houseProfit: 100,
    firstActivityEpochMs: null,
    lastActivityEpochMs: null,
    ...over,
  };
}

function crashBlock(): AdminGameStatsBlock {
  return {
    game: "CRASH",
    stats: statsBlock(),
    realRtpBps: 9600,
    targetRtpBps: 9700,
    toleranceBps: 200,
    rtpDeviationFlagged: false,
    highestCashoutMult: 512,
    avgCashoutMult: 180,
    bustCount: 7,
    bestSpinWin: null,
  };
}

describe("CasinoStatsPanel", () => {
  it("renders Crash-specific rows with multipliers", () => {
    render(<CasinoStatsPanel title="Crash" block={crashBlock().stats} game={crashBlock()} />);
    expect(screen.getByText("Höchster Cashout")).toBeInTheDocument();
    expect(screen.getByText("5,12×")).toBeInTheDocument();
    expect(screen.getByText("Busts")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    // in-tolerance band badge (|9600-9700|=100 <= 200)
    expect(screen.getByLabelText("RTP-Status: in Toleranz")).toBeInTheDocument();
  });

  it("renders Slots best line win and no Crash rows", () => {
    const slots: AdminGameStatsBlock = {
      game: "SLOTS",
      stats: statsBlock(),
      realRtpBps: 9500,
      targetRtpBps: 9600,
      toleranceBps: 100,
      rtpDeviationFlagged: false,
      highestCashoutMult: null,
      avgCashoutMult: null,
      bustCount: null,
      bestSpinWin: 4200,
    };
    render(<CasinoStatsPanel title="Slots" block={slots.stats} game={slots} />);
    expect(screen.getByText("Bester Line-Win")).toBeInTheDocument();
    expect(screen.getByText("4.200")).toBeInTheDocument();
    expect(screen.queryByText("Busts")).not.toBeInTheDocument();
  });

  it("renders the total block (no game) net-first without game rows", () => {
    render(
      <CasinoStatsPanel
        title="Gesamt"
        block={statsBlock({ net: -777, houseProfit: 777 })}
      />,
    );
    expect(screen.getByText("Gesamt")).toBeInTheDocument();
    expect(screen.getByText("-777")).toBeInTheDocument();
    // House profit (chip sink) is listed on the player panel too.
    expect(screen.getByText("Hausgewinn")).toBeInTheDocument();
    expect(screen.getByText("777")).toBeInTheDocument();
    expect(screen.queryByText("Realer RTP")).not.toBeInTheDocument();
  });
});
