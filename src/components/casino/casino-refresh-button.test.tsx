import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

import { CasinoRefreshButton } from "@/components/casino/casino-refresh-button";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("CasinoRefreshButton", () => {
  it("refreshes once, then blocks re-clicks until the 10s cooldown elapses", () => {
    const onRefresh = vi.fn();
    render(<CasinoRefreshButton onRefresh={onRefresh} refreshing={false} />);
    const button = screen.getByRole("button", {
      name: "Casino-Statistiken aktualisieren",
    });

    fireEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();

    // Halfway through the cooldown: still blocked, no extra refresh.
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);

    // After the full 10s window: enabled and clickable again.
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(button).not.toBeDisabled();
    fireEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });

  it("is disabled while a refresh is already in flight", () => {
    render(<CasinoRefreshButton onRefresh={vi.fn()} refreshing />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
