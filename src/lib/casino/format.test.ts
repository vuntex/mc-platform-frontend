import { describe, expect, it } from "vitest";

import {
  classifyRtpBand,
  formatBpsPercent,
  formatChips,
  formatMultiplier,
  gameLabel,
  NOT_APPLICABLE,
  NOT_COMPUTABLE,
  sinkSource,
} from "@/lib/casino/format";

describe("classifyRtpBand", () => {
  it("is in-tolerance when |real - target| <= tolerance", () => {
    expect(classifyRtpBand(9700, 9750, 100, false)).toBe("in-tolerance");
    expect(classifyRtpBand(9750, 9750, 0, false)).toBe("in-tolerance");
  });

  it("is out-of-band when |real - target| > tolerance", () => {
    expect(classifyRtpBand(9500, 9750, 100, false)).toBe("out-of-band");
  });

  it("computes against the delivered band regardless of the backend flag", () => {
    // tolerance present -> comparison wins over a (stale) flag
    expect(classifyRtpBand(9700, 9750, 100, true)).toBe("in-tolerance");
  });

  it("falls back to the backend flag when no tolerance band is supplied", () => {
    expect(classifyRtpBand(9500, 9750, null, true)).toBe("out-of-band");
    expect(classifyRtpBand(9500, 9750, null, false)).toBe("in-tolerance");
  });

  it("is not-computable when real or target RTP is null (e.g. handle = 0)", () => {
    expect(classifyRtpBand(null, 9750, 100, false)).toBe("not-computable");
    expect(classifyRtpBand(9700, null, 100, true)).toBe("not-computable");
  });
});

describe("formatBpsPercent", () => {
  it("renders bps as a de-DE percent", () => {
    expect(formatBpsPercent(9750)).toBe("97,50 %");
    expect(formatBpsPercent(10000)).toBe("100,00 %");
  });
  it("renders null as not computable", () => {
    expect(formatBpsPercent(null)).toBe(NOT_COMPUTABLE);
  });
});

describe("formatMultiplier", () => {
  it("renders hundredths as a multiplier", () => {
    expect(formatMultiplier(250)).toBe("2,50×");
    expect(formatMultiplier(100)).toBe("1,00×");
  });
  it("renders null as not applicable", () => {
    expect(formatMultiplier(null)).toBe(NOT_APPLICABLE);
  });
});

describe("formatChips", () => {
  it("groups thousands (de-DE) for whole-unit chips", () => {
    expect(formatChips(1234567)).toBe("1.234.567");
    expect(formatChips(-2500)).toBe("-2.500");
  });
  it("renders null as not applicable", () => {
    expect(formatChips(null)).toBe(NOT_APPLICABLE);
  });
  it("flags values beyond the safe-integer range instead of mis-rounding", () => {
    const beyond = Number.MAX_SAFE_INTEGER + 2;
    expect(formatChips(beyond).startsWith("≈")).toBe(true);
  });
});

describe("sinkSource", () => {
  it("frames positive house profit as a chip sink", () => {
    expect(sinkSource(500).direction).toBe("sink");
  });
  it("frames negative house profit as a chip source", () => {
    expect(sinkSource(-500).direction).toBe("source");
  });
});

describe("gameLabel", () => {
  it("maps known games and passes unknown values through", () => {
    expect(gameLabel("CRASH")).toBe("Crash");
    expect(gameLabel("SLOTS")).toBe("Slots");
    expect(gameLabel("ROULETTE")).toBe("ROULETTE");
  });
});
