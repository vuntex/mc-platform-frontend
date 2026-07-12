import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { CasinoBiggestWins } from "@/components/casino/casino-biggest-wins";
import type {
  ServerGameStatsBlock,
  ServerStatsBlock,
} from "@/lib/api/casino-types";

function serverStats(): ServerStatsBlock {
  return {
    handle: 1000,
    totalPayout: 950,
    houseProfit: 50,
    plays: 10,
    winningPlays: 4,
    hitRateBps: 4000,
    uniquePlayers: 3,
    realRtpBps: 9500,
  };
}

function gameBlock(over: Partial<ServerGameStatsBlock>): ServerGameStatsBlock {
  return {
    game: "SLOTS",
    stats: serverStats(),
    targetRtpBps: 9600,
    toleranceBps: 100,
    rtpDeviationFlagged: false,
    highestCashoutMult: null,
    avgCashoutMult: null,
    bustCount: null,
    bestSpinWin: null,
    ...over,
  };
}

describe("CasinoBiggestWins", () => {
  it("renders one card per game showing only that game's applicable metric", () => {
    render(
      <CasinoBiggestWins
        perGame={[
          gameBlock({ game: "CRASH", highestCashoutMult: 330, bestSpinWin: null }),
          gameBlock({ game: "SLOTS", bestSpinWin: 962_250, highestCashoutMult: null }),
        ]}
      />,
    );

    // Crash card: multiplier only
    expect(screen.getByText("Crash")).toBeInTheDocument();
    expect(screen.getByText("3,30×")).toBeInTheDocument();
    // Slots card: chip win only
    expect(screen.getByText("Slots")).toBeInTheDocument();
    expect(screen.getByText("962.250")).toBeInTheDocument();
    // each metric label appears once (no sparse "—" matrix)
    expect(screen.getByText("Höchster Cashout")).toBeInTheDocument();
    expect(screen.getByText("Bester Line-Win")).toBeInTheDocument();
  });

  it("shows a friendly note for a game without recorded wins", () => {
    render(
      <CasinoBiggestWins
        perGame={[gameBlock({ game: "OTHER", bestSpinWin: null, highestCashoutMult: null })]}
      />,
    );
    expect(screen.getByText("Noch keine Gewinne erfasst.")).toBeInTheDocument();
  });
});
