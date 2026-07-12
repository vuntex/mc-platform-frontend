import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { CasinoRtpTable } from "@/components/casino/casino-rtp-table";
import type {
  ServerGameStatsBlock,
  ServerStatsBlock,
} from "@/lib/api/casino-types";

function serverStats(over: Partial<ServerStatsBlock> = {}): ServerStatsBlock {
  return {
    handle: 1000,
    totalPayout: 950,
    houseProfit: 50,
    plays: 10,
    winningPlays: 4,
    hitRateBps: 4000,
    uniquePlayers: 3,
    realRtpBps: 9500,
    ...over,
  };
}

function gameBlock(over: Partial<ServerGameStatsBlock>): ServerGameStatsBlock {
  return {
    game: "SLOTS",
    stats: serverStats(),
    targetRtpBps: 9750,
    toleranceBps: 100,
    rtpDeviationFlagged: false,
    highestCashoutMult: null,
    avgCashoutMult: null,
    bustCount: null,
    bestSpinWin: null,
    ...over,
  };
}

describe("CasinoRtpTable", () => {
  it("shows in-tolerance, out-of-band, and not-computable indicators", () => {
    const perGame: ServerGameStatsBlock[] = [
      // in tolerance: |9750 - 9750| = 0 <= 100
      gameBlock({
        game: "SLOTS",
        stats: serverStats({ realRtpBps: 9750 }),
        targetRtpBps: 9750,
        toleranceBps: 100,
      }),
      // out of band: |9000 - 9700| = 700 > 100
      gameBlock({
        game: "CRASH",
        stats: serverStats({ realRtpBps: 9000 }),
        targetRtpBps: 9700,
        toleranceBps: 100,
        rtpDeviationFlagged: true,
      }),
      // not computable: real RTP null (handle = 0)
      gameBlock({
        game: "OTHER",
        stats: serverStats({ realRtpBps: null, handle: 0 }),
        targetRtpBps: 9750,
        toleranceBps: 100,
      }),
    ];

    render(<CasinoRtpTable perGame={perGame} />);

    expect(screen.getByLabelText("RTP-Status: in Toleranz")).toBeInTheDocument();
    expect(
      screen.getByLabelText("RTP-Status: außerhalb Band"),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("RTP-Status: nicht berechenbar"),
    ).toBeInTheDocument();
  });
});
