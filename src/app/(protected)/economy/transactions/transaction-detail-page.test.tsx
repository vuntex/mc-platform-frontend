import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useParams: () => ({ transactionId: "tx-1" }),
}));
vi.mock("@/hooks/use-transaction", () => ({ useTransaction: vi.fn() }));

import TransactionDetailPage from "@/app/(protected)/economy/transactions/[transactionId]/page";
import { useTransaction } from "@/hooks/use-transaction";
import type { UseTransactionResult } from "@/hooks/use-transaction";

const mockHook = vi.mocked(useTransaction);

function hookState(over: Partial<UseTransactionResult>): UseTransactionResult {
  return {
    transaction: null,
    status: "loading",
    error: null,
    reload: vi.fn(),
    ...over,
  };
}

beforeEach(() => mockHook.mockReset());

describe("TransactionDetailPage", () => {
  it("shows a clean not-found state for an unknown id", () => {
    mockHook.mockReturnValue(hookState({ status: "notfound" }));
    render(<TransactionDetailPage />);
    expect(
      screen.getByText("Transaktion nicht gefunden"),
    ).toBeInTheDocument();
  });

  it("renders the detail when the transaction is ready", () => {
    mockHook.mockReturnValue(
      hookState({
        status: "ready",
        transaction: {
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
        },
      }),
    );
    render(<TransactionDetailPage />);
    expect(screen.getByText("Steve")).toBeInTheDocument();
    expect(screen.getByText("Einzelbuchung")).toBeInTheDocument();
  });
});
