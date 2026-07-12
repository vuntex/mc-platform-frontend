import { describe, expect, it } from "vitest";

import type { ActiveModel } from "@/lib/api/casino-config-types";
import {
  buildPublishRequest,
  draftFromActive,
  isModelDirty,
  issuesFor,
  parseIntCsv,
  serializeIntCsv,
  validateDraft,
  type SlotModelDraft,
} from "@/lib/casino/slot-model";

const ACTIVE: ActiveModel = {
  version: 7,
  reels: 3,
  rows: 3,
  wildSymbolId: 3,
  rtpTargetBps: 9600,
  rtpToleranceBps: 50,
  symbols: [
    { symbolId: 1, name: "Cherry", tier: 1 },
    { symbolId: 2, name: "Seven", tier: 2 },
    { symbolId: 3, name: "Wild", tier: 3 },
  ],
  reelStrips: ["1,2,3,1", "2,1,3", "3,2,1"],
  paylines: ["0,0,0", "1,1,1", "2,2,2"],
  paytable: [
    { symbolId: 1, matchCount: 3, multiplierHundredths: 50 },
    { symbolId: 2, matchCount: 3, multiplierHundredths: 100 },
  ],
};

describe("parseIntCsv / serializeIntCsv", () => {
  it("round-trips a CSV of ints", () => {
    expect(parseIntCsv("12,4,27")).toEqual([12, 4, 27]);
    expect(serializeIntCsv([12, 4, 27])).toBe("12,4,27");
  });
  it("treats blank as empty and tolerates whitespace", () => {
    expect(parseIntCsv("")).toEqual([]);
    expect(parseIntCsv("  1 , 2 ,3 ")).toEqual([1, 2, 3]);
  });
});

describe("draftFromActive + buildPublishRequest round-trip", () => {
  it("parses CSV to arrays and serializes back to the identical wire shape", () => {
    const draft = draftFromActive(ACTIVE);
    expect(draft.reelStrips).toEqual([[1, 2, 3, 1], [2, 1, 3], [3, 2, 1]]);
    expect(draft.paylines).toEqual([[0, 0, 0], [1, 1, 1], [2, 2, 2]]);

    const req = buildPublishRequest(draft, ACTIVE.version, false);
    expect(req.reelStrips).toEqual(ACTIVE.reelStrips);
    expect(req.paylines).toEqual(ACTIVE.paylines);
    expect(req.expectedModelVersionRow).toBe(7);
    expect(req.force).toBe(false);
    expect("reason" in req).toBe(false);
  });

  it("includes a trimmed reason + force when forced", () => {
    const req = buildPublishRequest(draftFromActive(ACTIVE), 7, true, "  tuning  ");
    expect(req.force).toBe(true);
    expect(req.reason).toBe("tuning");
  });
});

describe("isModelDirty", () => {
  it("is false for an untouched draft", () => {
    expect(isModelDirty(draftFromActive(ACTIVE), ACTIVE)).toBe(false);
  });
  it("is true once a symbol/strip/paytable changes", () => {
    const draft = draftFromActive(ACTIVE);
    draft.paytable[0].multiplierHundredths = 75;
    expect(isModelDirty(draft, ACTIVE)).toBe(true);
  });
});

describe("validateDraft", () => {
  it("passes a well-formed draft", () => {
    expect(validateDraft(draftFromActive(ACTIVE)).ok).toBe(true);
  });

  it("flags an unknown symbol id in a reel strip at that reel", () => {
    const draft = draftFromActive(ACTIVE);
    draft.reelStrips[1] = [2, 99];
    const v = validateDraft(draft);
    expect(v.ok).toBe(false);
    expect(issuesFor(v, "reel", 1).length).toBeGreaterThan(0);
  });

  it("flags a payline of the wrong length and a bad row index", () => {
    const draft = draftFromActive(ACTIVE);
    draft.paylines[0] = [0, 0]; // too short
    draft.paylines[1] = [0, 9, 0]; // row 9 out of range
    const v = validateDraft(draft);
    expect(issuesFor(v, "payline", 0).length).toBeGreaterThan(0);
    expect(issuesFor(v, "payline", 1).length).toBeGreaterThan(0);
  });

  it("flags a duplicate paytable (symbol, matchCount) pair", () => {
    const draft = draftFromActive(ACTIVE);
    draft.paytable.push({ symbolId: 1, matchCount: 3, multiplierHundredths: 10 });
    const v = validateDraft(draft);
    expect(
      issuesFor(v, "paytable").some((i) => i.message.startsWith("Doppelter")),
    ).toBe(true);
    expect(v.ok).toBe(false);
  });

  it("flags a wild that is not a defined symbol", () => {
    const draft: SlotModelDraft = { ...draftFromActive(ACTIVE), wildSymbolId: 99 };
    const v = validateDraft(draft);
    expect(issuesFor(v, "wild").length).toBe(1);
  });
});
