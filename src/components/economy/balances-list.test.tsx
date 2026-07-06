import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { BalancesList } from "@/components/economy/balances-list";
import type { PlayerBalanceEntry } from "@/lib/api/economy-types";

function bal(over: Partial<PlayerBalanceEntry>): PlayerBalanceEntry {
  return {
    currencyCode: "COINS",
    displayName: "Coins",
    symbol: "$",
    decimalPlaces: 0,
    balance: 100,
    ...over,
  };
}

describe("BalancesList", () => {
  it("shows an empty-but-intact state", () => {
    render(<BalancesList balances={[]} emptyLabel="Nichts" />);
    expect(screen.getByText("Nichts")).toBeInTheDocument();
  });

  it("renders amounts at the currency precision with the symbol", () => {
    render(<BalancesList balances={[bal({ decimalPlaces: 2, balance: 12345 })]} />);
    expect(screen.getByText("Coins")).toBeInTheDocument();
    expect(screen.getByText(/123,45/)).toBeInTheDocument();
    expect(screen.getByText("$")).toBeInTheDocument();
  });

  it("falls back to the currency code when the symbol is null", () => {
    render(
      <BalancesList balances={[bal({ symbol: null, currencyCode: "GEMS", displayName: "Gems", balance: 5 })]} />,
    );
    expect(screen.getByText("Gems")).toBeInTheDocument();
    expect(screen.getByText("GEMS")).toBeInTheDocument();
  });
});
