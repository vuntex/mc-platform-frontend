import { describe, expect, it } from "vitest";

import { classifyTransactionError } from "@/hooks/use-transaction";

/** Axios-shaped error recognised by axios.isAxiosError (isAxiosError flag). */
function axiosLike(status: number) {
  return { isAxiosError: true, response: { status, data: {} } };
}

describe("classifyTransactionError", () => {
  it("maps 404 to notfound (FR-013)", () => {
    expect(classifyTransactionError(axiosLike(404))).toBe("notfound");
  });
  it("maps 403 to forbidden", () => {
    expect(classifyTransactionError(axiosLike(403))).toBe("forbidden");
  });
  it("maps other statuses to error", () => {
    expect(classifyTransactionError(axiosLike(500))).toBe("error");
  });
  it("maps non-axios failures to error", () => {
    expect(classifyTransactionError(new Error("boom"))).toBe("error");
  });
});
