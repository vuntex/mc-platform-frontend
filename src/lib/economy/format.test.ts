import { describe, expect, it } from "vitest";

import {
  formatAmount,
  formatAmountParts,
  formatMoney,
  isAmountExact,
} from "@/lib/economy/format";

describe("formatAmount", () => {
  it("renders whole-unit currencies (decimalPlaces 0) with grouping", () => {
    expect(formatAmount(100, 0)).toBe("100");
    expect(formatAmount(1234567, 0)).toBe("1.234.567");
  });

  it("places the decimal comma via integer slicing (no float math)", () => {
    expect(formatAmount(12345, 2)).toBe("123,45");
    expect(formatAmount(5, 2)).toBe("0,05");
    expect(formatAmount(100, 2)).toBe("1,00");
  });

  it("groups large integer parts with fractional digits", () => {
    expect(formatAmount(123456789, 2)).toBe("1.234.567,89");
  });

  it("handles negative amounts", () => {
    expect(formatAmount(-12345, 2)).toBe("-123,45");
    expect(formatAmount(-100, 0)).toBe("-100");
  });

  it("flags values beyond the safe-integer range instead of silently mis-rounding", () => {
    const huge = Number.MAX_SAFE_INTEGER + 10;
    expect(isAmountExact(huge)).toBe(false);
    expect(formatAmount(huge, 0).startsWith("≈")).toBe(true);
    expect(formatAmountParts(huge, 0).exact).toBe(false);
  });

  it("marks safe-range values as exact", () => {
    expect(isAmountExact(9007199254740991)).toBe(true);
    expect(formatAmountParts(12345, 2).exact).toBe(true);
  });
});

describe("formatMoney", () => {
  it("appends the symbol when present", () => {
    expect(formatMoney(12345, 2, "$", "COINS")).toBe("123,45 $");
  });
  it("falls back to the currency code when symbol is null", () => {
    expect(formatMoney(5, 0, null, "GEMS")).toBe("5 GEMS");
  });
});
