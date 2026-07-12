import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import CasinoStatsPage from "@/app/(protected)/economy/casino/page";

const getServerCasinoStats = vi.fn();
vi.mock("@/lib/api/casino", () => ({
  getServerCasinoStats: () => getServerCasinoStats(),
}));

/** Minimal object that `axios.isAxiosError` + our error helpers treat as a 403. */
function forbiddenError() {
  return Object.assign(new Error("Forbidden"), {
    isAxiosError: true,
    response: { status: 403, data: { error: "permission_denied" } },
  });
}

beforeEach(() => {
  getServerCasinoStats.mockReset();
});

describe("CasinoStatsPage", () => {
  it("renders a clean no-access state (not a broken page) on 403", async () => {
    getServerCasinoStats.mockRejectedValue(forbiddenError());

    render(<CasinoStatsPage />);

    // The page shell (heading) stays intact...
    expect(screen.getByRole("heading", { name: "Casino" })).toBeInTheDocument();
    // ...and the forbidden state names the required node.
    expect(
      await screen.findByText("permission.casino.stats"),
    ).toBeInTheDocument();
    expect(screen.getByText("Keine Berechtigung")).toBeInTheDocument();
  });

  it("renders the server stats when authorized", async () => {
    getServerCasinoStats.mockResolvedValue({
      global: {
        handle: 1000,
        totalPayout: 900,
        houseProfit: 100,
        plays: 10,
        winningPlays: 4,
        hitRateBps: 4000,
        uniquePlayers: 3,
        realRtpBps: 9000,
      },
      perGame: [],
    });

    render(<CasinoStatsPage />);

    // handle value rendered -> authorized, data path works
    expect(await screen.findByText("1.000")).toBeInTheDocument();
  });
});
