import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { EconomyFilters } from "@/components/economy/economy-filters";

describe("EconomyFilters", () => {
  it("renders currency/type/source by default", () => {
    render(<EconomyFilters value={{}} onChange={() => {}} />);
    expect(screen.getByLabelText("Währung")).toBeInTheDocument();
    expect(screen.getByLabelText("Typ")).toBeInTheDocument();
    expect(screen.getByLabelText("Quelle")).toBeInTheDocument();
  });

  it("omits the source field when not requested (player tab)", () => {
    render(
      <EconomyFilters
        value={{}}
        onChange={() => {}}
        fields={{ currency: true, type: true }}
      />,
    );
    expect(screen.queryByLabelText("Quelle")).not.toBeInTheDocument();
  });

  it("commits the free-text currency on blur", () => {
    const onChange = vi.fn();
    render(<EconomyFilters value={{}} onChange={onChange} />);
    const input = screen.getByLabelText("Währung");
    fireEvent.change(input, { target: { value: "coins " } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith({ currency: "coins" });
  });

  it("commits source on Enter", () => {
    const onChange = vi.fn();
    render(<EconomyFilters value={{}} onChange={onChange} />);
    const input = screen.getByLabelText("Quelle");
    fireEvent.change(input, { target: { value: "WEBSHOP" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith({ source: "WEBSHOP" });
  });
});
