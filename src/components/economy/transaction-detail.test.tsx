import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { TransactionDetail } from "@/components/economy/transaction-detail";
import { __resetNameCache } from "@/lib/economy/name-cache";
import type { TransactionDetailResponse } from "@/lib/api/economy-types";

function tx(
  over: Partial<TransactionDetailResponse> = {},
): TransactionDetailResponse {
  return {
    transactionId: "tx-1",
    correlationId: null,
    kind: "SINGLE",
    currencyCode: "COINS",
    displayName: "Coins",
    symbol: "$",
    decimalPlaces: 0,
    amount: 50,
    source: "WEB",
    metadata: null,
    timestampEpochMilli: 0,
    legs: [
      { playerUuid: "p1", playerName: "Steve", eventType: "CREDITED", balanceAfter: 50 },
    ],
    ...over,
  };
}

beforeEach(() => __resetNameCache());

describe("TransactionDetail", () => {
  it("renders a SINGLE transaction with one leg", () => {
    render(<TransactionDetail tx={tx()} />);
    expect(screen.getByText("Einzelbuchung")).toBeInTheDocument();
    expect(screen.getByText("Steve")).toBeInTheDocument();
  });

  it("renders a TRANSFER with both legs", () => {
    render(
      <TransactionDetail
        tx={tx({
          kind: "TRANSFER",
          correlationId: "c1",
          legs: [
            { playerUuid: "p1", playerName: "Steve", eventType: "TRANSFER_OUT", balanceAfter: 50 },
            { playerUuid: "p2", playerName: "Alex", eventType: "TRANSFER_IN", balanceAfter: 150 },
          ],
        })}
      />,
    );
    expect(screen.getByText("Überweisung")).toBeInTheDocument();
    expect(screen.getByText("Steve")).toBeInTheDocument();
    expect(screen.getByText("Alex")).toBeInTheDocument();
  });

  it("renders a broken 1-leg transfer without crashing", () => {
    render(
      <TransactionDetail
        tx={tx({
          kind: "TRANSFER",
          legs: [
            { playerUuid: "p1", playerName: "Steve", eventType: "TRANSFER_OUT", balanceAfter: 50 },
          ],
        })}
      />,
    );
    expect(screen.getByText("Überweisung")).toBeInTheDocument();
    expect(screen.getByText("Steve")).toBeInTheDocument();
  });

  it("shows metadata when present", () => {
    render(<TransactionDetail tx={tx({ metadata: '{"note":"hi"}' })} />);
    expect(screen.getByText("Metadaten")).toBeInTheDocument();
    expect(screen.getByText(/"note": "hi"/)).toBeInTheDocument();
  });
});
