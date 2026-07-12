import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { CasinoStatusOverview } from "@/components/casino-control/casino-status-overview";
import type { CasinoStatusResponse } from "@/lib/api/casino-control-types";

function status(over: Partial<CasinoStatusResponse> = {}): CasinoStatusResponse {
  return {
    maintenance: false,
    games: [
      { game: "CRASH", status: "AVAILABLE" },
      { game: "SLOTS", status: "AVAILABLE" },
    ],
    ...over,
  };
}

describe("CasinoStatusOverview", () => {
  it("shows 'geöffnet' when maintenance is off and all games are available", () => {
    render(<CasinoStatusOverview data={status()} />);
    expect(screen.getByText("Casino geöffnet")).toBeInTheDocument();
  });

  it("global maintenance DOMINATES the headline regardless of game flags", () => {
    // Even with a game reported AVAILABLE, maintenance closes everything.
    render(
      <CasinoStatusOverview
        data={status({
          maintenance: true,
          games: [{ game: "CRASH", status: "MAINTENANCE" }],
        })}
      />,
    );
    expect(screen.getByText("Casino geschlossen")).toBeInTheDocument();
    expect(
      screen.getByText(/Globaler Wartungsmodus ist aktiv/),
    ).toBeInTheDocument();
  });

  it("reports a partial-open state and names the closed games", () => {
    render(
      <CasinoStatusOverview
        data={status({
          games: [
            { game: "CRASH", status: "AVAILABLE" },
            { game: "SLOTS", status: "DISABLED" },
          ],
        })}
      />,
    );
    expect(screen.getByText("Casino teilweise geöffnet")).toBeInTheDocument();
    expect(screen.getByText(/Geschlossen: Slots/)).toBeInTheDocument();
  });
});
