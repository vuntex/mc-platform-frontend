import { describe, expect, it } from "vitest";

import {
  directionLabel,
  parseAmountInput,
  projectedBalance,
  validateAdjustment,
  wouldOverdraw,
} from "@/lib/economy/adjustment";
import { MAX_CHIP_ADJUSTMENT_UNITS } from "@/lib/config";

describe("directionLabel", () => {
  it("names both directions in operator terms", () => {
    expect(directionLabel("CREDIT")).toBe("Gutschrift");
    expect(directionLabel("DEBIT")).toBe("Abzug");
  });
});

describe("parseAmountInput", () => {
  it("accepts a positive whole number", () => {
    expect(parseAmountInput("5000")).toBe(5000);
    expect(parseAmountInput("  42 ")).toBe(42);
  });

  it("rejects empty, zero, negative, decimal, and junk", () => {
    for (const bad of ["", "   ", "0", "-5", "3.5", "1e3", "abc", "5 0", "+5"]) {
      expect(parseAmountInput(bad)).toBeNull();
    }
  });
});

describe("validateAdjustment", () => {
  it("is valid with a positive amount and non-empty reason", () => {
    const v = validateAdjustment({
      direction: "CREDIT",
      amount: "5000",
      reason: "Erstattung Bug #1234",
    });
    expect(v.valid).toBe(true);
    expect(v.amount).toBe(5000);
    expect(v.reason).toBe("Erstattung Bug #1234");
    expect(v.amountError).toBeNull();
    expect(v.reasonError).toBeNull();
  });

  it("is never valid without a reason (empty -> submit locked)", () => {
    const v = validateAdjustment({
      direction: "DEBIT",
      amount: "5000",
      reason: "   ",
    });
    expect(v.valid).toBe(false);
  });

  it("does not flag a pristine empty amount as an error, but is not valid", () => {
    const v = validateAdjustment({
      direction: "CREDIT",
      amount: "",
      reason: "x",
    });
    expect(v.amountError).toBeNull();
    expect(v.valid).toBe(false);
  });

  it("flags a non-integer amount", () => {
    const v = validateAdjustment({
      direction: "CREDIT",
      amount: "3.5",
      reason: "x",
    });
    expect(v.amountError).not.toBeNull();
    expect(v.valid).toBe(false);
  });

  it("flags an amount above the backend ceiling", () => {
    const v = validateAdjustment({
      direction: "CREDIT",
      amount: String(MAX_CHIP_ADJUSTMENT_UNITS + 1),
      reason: "x",
    });
    expect(v.amountError).not.toBeNull();
    expect(v.valid).toBe(false);
  });

  it("accepts exactly the ceiling", () => {
    const v = validateAdjustment({
      direction: "CREDIT",
      amount: String(MAX_CHIP_ADJUSTMENT_UNITS),
      reason: "x",
    });
    expect(v.valid).toBe(true);
  });

  it("flags a reason over 512 chars", () => {
    const v = validateAdjustment({
      direction: "CREDIT",
      amount: "1",
      reason: "a".repeat(513),
    });
    expect(v.reasonError).not.toBeNull();
    expect(v.valid).toBe(false);
  });
});

describe("projectedBalance", () => {
  it("adds on credit and subtracts on debit", () => {
    expect(projectedBalance(10000, "CREDIT", 5000)).toBe(15000);
    expect(projectedBalance(10000, "DEBIT", 4000)).toBe(6000);
  });

  it("computes a negative debit result (caller flags overdraw)", () => {
    expect(projectedBalance(1000, "DEBIT", 5000)).toBe(-4000);
  });

  it("returns null when a value is beyond the safe-integer range", () => {
    expect(projectedBalance(Number.MAX_SAFE_INTEGER, "CREDIT", 5000)).toBeNull();
  });
});

describe("wouldOverdraw", () => {
  it("is true only for a debit exceeding the current balance", () => {
    expect(wouldOverdraw(1000, "DEBIT", 5000)).toBe(true);
    expect(wouldOverdraw(1000, "DEBIT", 1000)).toBe(false);
    expect(wouldOverdraw(1000, "CREDIT", 999999)).toBe(false);
  });
});
