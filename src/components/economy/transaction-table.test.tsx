import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { TransactionTable } from "@/components/economy/transaction-table";
import { __resetNameCache, rememberName } from "@/lib/economy/name-cache";
import {
  __resetCurrencyCache,
  rememberCurrency,
} from "@/lib/economy/currency-cache";
import type { EconomyEventEntry } from "@/lib/api/economy-types";

function entry(over: Partial<EconomyEventEntry>): EconomyEventEntry {
  return {
    sequenceNo: 1,
    currencyCode: "COINS",
    eventType: "CREDITED",
    amount: 100,
    balanceAfter: 100,
    transactionId: "tx-1",
    source: "WEB",
    correlationId: null,
    counterpartyUuid: null,
    timestampEpochMilli: 1_750_000_000_000,
    playerUuid: "p1",
    playerName: "Steve",
    ...over,
  };
}

beforeEach(() => {
  __resetNameCache();
  __resetCurrencyCache();
});

describe("TransactionTable", () => {
  it("shows an empty state when there are no entries", () => {
    render(<TransactionTable entries={[]} emptyLabel="Nichts da" />);
    expect(screen.getByText("Nichts da")).toBeInTheDocument();
  });

  it("renders player name, type label, and signed amount at the currency precision", () => {
    rememberName("p1", "Steve");
    rememberCurrency({
      currencyCode: "COINS",
      displayName: "Coins",
      symbol: "$",
      decimalPlaces: 2,
    });
    render(<TransactionTable entries={[entry({ amount: 12345 })]} />);

    expect(screen.getByText("Steve")).toBeInTheDocument();
    expect(screen.getByText("Gutschrift")).toBeInTheDocument();
    // +123,45 at decimalPlaces 2, with the $ symbol
    expect(screen.getByText(/123,45/)).toBeInTheDocument();
    expect(screen.getByText("$")).toBeInTheDocument();
  });

  it("shows the transfer counterparty inline (no extra call)", () => {
    rememberName("p1", "Steve");
    rememberName("p2", "Alex");
    render(
      <TransactionTable
        entries={[
          entry({
            eventType: "TRANSFER_OUT",
            counterpartyUuid: "p2",
            amount: 50,
          }),
        ]}
      />,
    );
    expect(screen.getByText("Alex")).toBeInTheDocument();
    expect(screen.getByText(/-50/)).toBeInTheDocument();
  });

  it("fires onRowClick with the transactionId", () => {
    const onRowClick = vi.fn();
    render(
      <TransactionTable
        entries={[entry({ transactionId: "tx-42" })]}
        onRowClick={onRowClick}
      />,
    );
    fireEvent.click(screen.getByText("Steve"));
    expect(onRowClick).toHaveBeenCalledWith("tx-42");
  });
});
