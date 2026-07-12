import { describe, expect, it } from "vitest";

import { groupNumber } from "@/components/casino-config/number-input";

describe("groupNumber", () => {
  it("adds de-DE thousands separators", () => {
    expect(groupNumber("100000")).toBe("100.000");
    expect(groupNumber("100000000")).toBe("100.000.000");
    expect(groupNumber("999")).toBe("999");
    expect(groupNumber("1000")).toBe("1.000");
  });
  it("handles empty, negatives, and leading zeros", () => {
    expect(groupNumber("")).toBe("");
    expect(groupNumber("-2500")).toBe("-2.500");
    expect(groupNumber("007")).toBe("7");
  });
  it("keeps precision for BIGINT-scale values (string-based)", () => {
    expect(groupNumber("9007199254740993")).toBe("9.007.199.254.740.993");
  });
  it("returns non-numeric input unchanged", () => {
    expect(groupNumber("exponential")).toBe("exponential");
  });
});
