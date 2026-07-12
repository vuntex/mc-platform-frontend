import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { CasinoHardStopCard } from "@/components/casino-control/casino-hard-stop-card";

describe("CasinoHardStopCard", () => {
  it("requires a reason before the destructive confirm is enabled", async () => {
    const onHardStop = vi.fn().mockResolvedValue({
      roundId: "r-1",
      refundedBets: 3,
      refundedAmount: 1500,
    });
    render(<CasinoHardStopCard running={false} busy={false} onHardStop={onHardStop} />);

    fireEvent.click(screen.getByRole("button", { name: /Crash Hard-Stop …/ }));

    const confirm = screen.getByRole("button", {
      name: /Runde abbrechen & erstatten/,
    });
    expect(confirm).toBeDisabled();
    expect(onHardStop).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Grund/), {
      target: { value: "Exploit bestätigt" },
    });
    expect(confirm).toBeEnabled();

    fireEvent.click(confirm);
    expect(onHardStop).toHaveBeenCalledWith("Exploit bestätigt");

    // On success the dialog shows exactly what was aborted + refunded.
    expect(await screen.findByText("Hard-Stop ausgeführt")).toBeInTheDocument();
    expect(screen.getByText(/3/)).toBeInTheDocument();
  });

  it("locks the trigger while another command is in flight", () => {
    render(
      <CasinoHardStopCard running={false} busy onHardStop={vi.fn()} />,
    );
    expect(
      screen.getByRole("button", { name: /Crash Hard-Stop …/ }),
    ).toBeDisabled();
  });
});
