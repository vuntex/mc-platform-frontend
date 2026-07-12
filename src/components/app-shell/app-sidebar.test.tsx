import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { AppSidebar } from "@/components/app-shell/app-sidebar";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

const can = vi.fn();
vi.mock("@/auth/auth-context", () => ({ useAuth: () => ({ can }) }));

beforeEach(() => {
  can.mockReset();
});

describe("AppSidebar nav gating", () => {
  it("shows the Wirtschaft category and Casino child for a casino.stats-only holder", () => {
    // Holds ONLY permission.casino.stats (no permission.economy.read).
    can.mockImplementation((node: string) => node === "permission.casino.stats");

    render(<AppSidebar />);

    expect(screen.getByText("Wirtschaft")).toBeInTheDocument();
    expect(screen.getByText("Casino")).toBeInTheDocument();
  });

  it("hides the Wirtschaft category when neither its own nor a child permission is held", () => {
    can.mockReturnValue(false);

    render(<AppSidebar />);

    expect(screen.queryByText("Wirtschaft")).not.toBeInTheDocument();
    expect(screen.queryByText("Casino")).not.toBeInTheDocument();
    // Unpermissioned always-visible item still renders.
    expect(screen.getByText("Übersicht")).toBeInTheDocument();
  });
});
