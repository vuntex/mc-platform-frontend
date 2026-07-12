import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { CasinoSummaryCards } from "@/components/casino/casino-summary-cards";
import type { ServerStatsBlock } from "@/lib/api/casino-types";

function global(over: Partial<ServerStatsBlock> = {}): ServerStatsBlock {
  return {
    handle: 1_000_000,
    totalPayout: 950_000,
    houseProfit: 50_000,
    plays: 100,
    winningPlays: 40,
    hitRateBps: 4000,
    uniquePlayers: 12,
    realRtpBps: 9500,
    ...over,
  };
}

describe("CasinoSummaryCards", () => {
  it("renders handle, payout and house profit", () => {
    render(<CasinoSummaryCards global={global()} />);
    expect(screen.getByText("1.000.000")).toBeInTheDocument();
    expect(screen.getByText("950.000")).toBeInTheDocument();
    expect(screen.getByText("50.000")).toBeInTheDocument();
  });

  it("frames positive house profit as a chip sink", () => {
    render(<CasinoSummaryCards global={global({ houseProfit: 50_000 })} />);
    expect(screen.getByText(/dem Kreislauf entzogen/)).toBeInTheDocument();
  });

  it("frames negative house profit as a chip source", () => {
    render(<CasinoSummaryCards global={global({ houseProfit: -7_500 })} />);
    expect(screen.getByText(/dem Kreislauf zugeführt/)).toBeInTheDocument();
    expect(screen.getByText("-7.500")).toBeInTheDocument();
  });
});
