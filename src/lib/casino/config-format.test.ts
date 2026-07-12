import { describe, expect, it } from "vitest";

import {
  changeGroupLabel,
  classifyGuardrail,
  crashTargetRtpBps,
  formatBpsPercent,
  formatScalarValue,
  growthLabel,
  scalarMetaFor,
  verdictInfo,
} from "@/lib/casino/config-format";

describe("crashTargetRtpBps", () => {
  it("derives target RTP as 10000 - house edge (bps)", () => {
    expect(crashTargetRtpBps(100)).toBe(9900);
    expect(crashTargetRtpBps(0)).toBe(10000);
  });
  it("is null-safe", () => {
    expect(crashTargetRtpBps(null)).toBeNull();
  });
});

describe("formatBpsPercent (re-exported)", () => {
  it("formats bps as a de-DE percent", () => {
    expect(formatBpsPercent(9900)).toBe("99,00 %");
  });
});

describe("classifyGuardrail", () => {
  const min = 8500;
  const max = 9950;
  const ceiling = 10000;

  it("flags >= hard ceiling as a hard block", () => {
    expect(classifyGuardrail(10000, min, max, ceiling)).toBe("hard-block");
    expect(classifyGuardrail(10500, min, max, ceiling)).toBe("hard-block");
  });
  it("flags below min or above max (but under ceiling) as out-of-band", () => {
    expect(classifyGuardrail(8000, min, max, ceiling)).toBe("out-of-band");
    expect(classifyGuardrail(9990, min, max, ceiling)).toBe("out-of-band");
  });
  it("accepts a value inside the band", () => {
    expect(classifyGuardrail(9600, min, max, ceiling)).toBe("in-band");
  });
  it("ignores null band edges", () => {
    expect(classifyGuardrail(9600, null, null, null)).toBe("in-band");
  });
});

describe("verdictInfo", () => {
  it("maps each verdict to a label + tone", () => {
    expect(verdictInfo("IN_BAND").tone).toBe("ok");
    expect(verdictInfo("WARN").tone).toBe("warn");
    expect(verdictInfo("HARD_BLOCK").tone).toBe("block");
  });
  it("passes an unknown verdict through", () => {
    expect(verdictInfo("FUTURE").label).toBe("FUTURE");
  });
});

describe("changeGroupLabel / growthLabel", () => {
  it("labels known values and passes unknown ones through", () => {
    expect(changeGroupLabel("SLOT_MODEL")).toBe("Slot-Modell");
    expect(changeGroupLabel("FUTURE")).toBe("FUTURE");
    expect(growthLabel("exponential")).toBe("Exponentiell");
    expect(growthLabel("mystery")).toBe("mystery");
  });
});

describe("scalarMetaFor", () => {
  it("returns rich metadata for a known key and marks the house edge RTP-relevant", () => {
    const meta = scalarMetaFor("casino.crash.house_edge_bps", 100);
    expect(meta.label).toBe("House Edge");
    expect(meta.unit).toBe("bps");
    expect(meta.rtpRelevant).toBe(true);
  });
  it("falls back to a generic typed input for an unknown key", () => {
    expect(scalarMetaFor("casino.unknown.thing_bps", 5).kind).toBe("integer");
    expect(scalarMetaFor("casino.unknown.ratio", 1.5).kind).toBe("decimal");
    expect(scalarMetaFor("casino.unknown.flag", true).kind).toBe("boolean");
    expect(scalarMetaFor("casino.unknown.name", "x").kind).toBe("text");
  });
});

describe("formatScalarValue", () => {
  it("renders enums, booleans, and numbers with units", () => {
    expect(formatScalarValue("casino.crash.growth", "exponential")).toBe(
      "Exponentiell",
    );
    expect(formatScalarValue("casino.crash.house_edge_bps", 100)).toBe("100 bps");
    expect(formatScalarValue("casino.exchange.enabled", true)).toBe("an");
  });
});
