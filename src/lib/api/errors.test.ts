import { describe, expect, it } from "vitest";

import { describeApiError, messageForErrorCode } from "@/lib/api/errors";

/** Axios-shaped error recognised by axios.isAxiosError (isAxiosError flag). */
function axiosErr(status: number, code?: string, message?: string) {
  return { isAxiosError: true, response: { status, data: { error: code, message } } };
}

describe("messageForErrorCode", () => {
  it("maps known permission/authority codes", () => {
    expect(messageForErrorCode("authority_ceiling")).toBe("Dafür reicht dein Rang nicht.");
    expect(messageForErrorCode("last_top_tier")).toMatch(/Top-Rang/);
    expect(messageForErrorCode("role_name_conflict")).toMatch(/Namen/);
    expect(messageForErrorCode("role_inheritance_cycle")).toMatch(/Zyklus/);
  });
  it("returns undefined for unknown or absent codes", () => {
    expect(messageForErrorCode("nope")).toBeUndefined();
    expect(messageForErrorCode(undefined)).toBeUndefined();
  });
});

describe("describeApiError precedence", () => {
  it("prefers the mapped error code over the raw backend message and generic 403", () => {
    expect(
      describeApiError(axiosErr(403, "authority_ceiling", "raw backend text"), "fb"),
    ).toBe("Dafür reicht dein Rang nicht.");
  });
  it("falls back to the backend message for an unmapped code", () => {
    expect(describeApiError(axiosErr(409, "totally_unmapped", "Domänen-Regel X"), "fb")).toBe(
      "Domänen-Regel X",
    );
  });
  it("uses the generic 403 hint when there is no code and no message", () => {
    expect(describeApiError(axiosErr(403), "fb")).toBe(
      "Du hast keine Berechtigung für diese Aktion.",
    );
  });
  it("uses the caller fallback when nothing else applies", () => {
    expect(describeApiError(axiosErr(500), "fb")).toBe("fb");
  });
});
