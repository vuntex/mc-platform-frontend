import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ChipAdjustmentDialog } from "@/components/economy/chip-adjustment-dialog";

// Deterministic key sequence + a controllable API so we can assert exactly which
// idempotency key each POST carries (the double-booking guard).
const { adjustPlayerChips, keyState } = vi.hoisted(() => ({
  adjustPlayerChips: vi.fn(),
  keyState: { n: 0 },
}));

vi.mock("@/lib/api/economy", () => ({
  adjustPlayerChips,
  newIdempotencyKey: () => `key-${++keyState.n}`,
}));

const PLAYER = { uuid: "u-1", name: "Steve" };

function ok(overrides = {}) {
  return {
    player: PLAYER.uuid,
    currency: "CHIPS",
    direction: "CREDIT" as const,
    amount: 5000,
    balance: 15000,
    replayed: false,
    ...overrides,
  };
}

function openAndFill(amount = "5000", reason = "Erstattung Bug #1234") {
  fireEvent.click(screen.getByRole("button", { name: /Chips anpassen/ }));
  fireEvent.change(screen.getByLabelText(/Betrag/), { target: { value: amount } });
  fireEvent.change(screen.getByLabelText(/Grund/), { target: { value: reason } });
}

describe("ChipAdjustmentDialog", () => {
  beforeEach(() => {
    adjustPlayerChips.mockReset();
    keyState.n = 0;
  });

  it("gates the confirm step behind a valid amount + non-empty reason, then shows the exact effect", async () => {
    render(
      <ChipAdjustmentDialog
        player={PLAYER}
        currentBalance={10000}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Chips anpassen/ }));
    const weiter = screen.getByRole("button", { name: "Weiter" });
    expect(weiter).toBeDisabled();

    // Amount alone is not enough — reason is mandatory.
    fireEvent.change(screen.getByLabelText(/Betrag/), { target: { value: "5000" } });
    expect(weiter).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Grund/), {
      target: { value: "Erstattung Bug #1234" },
    });
    expect(weiter).toBeEnabled();

    fireEvent.click(weiter);

    // Confirm step states the exact effect and the resulting balance.
    expect(screen.getByText(/Gutschrift von 5\.000 Chips/)).toBeInTheDocument();
    expect(screen.getByText(/Erstattung Bug #1234/)).toBeInTheDocument();
    expect(screen.getByText(/15\.000 Chips/)).toBeInTheDocument();
  });

  it("sends the direction/amount/reason and one fresh idempotency key on confirm", async () => {
    adjustPlayerChips.mockResolvedValue(ok());
    const onSuccess = vi.fn();
    render(
      <ChipAdjustmentDialog player={PLAYER} currentBalance={10000} onSuccess={onSuccess} />,
    );

    openAndFill();
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    fireEvent.click(screen.getByRole("button", { name: /Gutschrift buchen/ }));

    await waitFor(() => expect(adjustPlayerChips).toHaveBeenCalledTimes(1));
    expect(adjustPlayerChips).toHaveBeenCalledWith("u-1", {
      direction: "CREDIT",
      amount: 5000,
      reason: "Erstattung Bug #1234",
      idempotencyKey: "key-1",
    });
    await waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ balance: 15000 })),
    );
  });

  it("reuses the SAME key when retrying a failed booking (no double-book)", async () => {
    adjustPlayerChips
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(ok());
    const onSuccess = vi.fn();
    render(
      <ChipAdjustmentDialog player={PLAYER} currentBalance={10000} onSuccess={onSuccess} />,
    );

    openAndFill();
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));

    const buchen = screen.getByRole("button", { name: /Gutschrift buchen/ });
    fireEvent.click(buchen);

    // First attempt fails: the error is surfaced and we stay on the confirm step.
    expect(await screen.findByText(/konnte nicht gebucht werden/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Gutschrift buchen/ }));
    await waitFor(() => expect(adjustPlayerChips).toHaveBeenCalledTimes(2));

    // Both POSTs carried the identical key — a retry replays, it never re-books.
    expect(adjustPlayerChips.mock.calls[0][1].idempotencyKey).toBe("key-1");
    expect(adjustPlayerChips.mock.calls[1][1].idempotencyKey).toBe("key-1");
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it("mints a NEW key after the operator edits the adjustment (fresh intent)", async () => {
    adjustPlayerChips.mockResolvedValue(ok({ amount: 7000, balance: 17000 }));
    render(
      <ChipAdjustmentDialog player={PLAYER} currentBalance={10000} onSuccess={vi.fn()} />,
    );

    openAndFill("5000");
    fireEvent.click(screen.getByRole("button", { name: "Weiter" })); // -> key-1
    fireEvent.click(screen.getByRole("button", { name: /Zurück/ }));

    // Change the amount → this is a different intended adjustment.
    fireEvent.change(screen.getByLabelText(/Betrag/), { target: { value: "7000" } });
    fireEvent.click(screen.getByRole("button", { name: "Weiter" })); // -> key-2
    fireEvent.click(screen.getByRole("button", { name: /Gutschrift buchen/ }));

    await waitFor(() => expect(adjustPlayerChips).toHaveBeenCalledTimes(1));
    expect(adjustPlayerChips.mock.calls[0][1]).toMatchObject({
      amount: 7000,
      idempotencyKey: "key-2",
    });
  });

  it("disables the confirm button while a booking is in flight (no double-click)", async () => {
    let resolve: (v: unknown) => void = () => {};
    adjustPlayerChips.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    render(
      <ChipAdjustmentDialog player={PLAYER} currentBalance={10000} onSuccess={vi.fn()} />,
    );

    openAndFill();
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    const buchen = screen.getByRole("button", { name: /Gutschrift buchen/ });
    fireEvent.click(buchen);

    await waitFor(() => expect(buchen).toBeDisabled());
    fireEvent.click(buchen); // ignored while pending
    expect(adjustPlayerChips).toHaveBeenCalledTimes(1);

    // Settle the in-flight request so the final state update lands inside act().
    await act(async () => {
      resolve(ok());
    });
  });
});
