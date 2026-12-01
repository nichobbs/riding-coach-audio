import { describe, it, expect } from "vitest";
import { parseJoinParams, normalizeCode } from "./joinParams";

describe("normalizeCode", () => {
  it("uppercases and strips spaces and dashes", () => {
    expect(normalizeCode(" ab c-234 ")).toBe("ABC234");
  });
  it("rejects wrong length or ambiguous characters", () => {
    expect(normalizeCode("ABC12")).toBeNull();
    expect(normalizeCode("ABCOI0")).toBeNull();
  });
});

describe("parseJoinParams", () => {
  it("parses a coach link with a lowercase code", () => {
    expect(parseJoinParams("https://x.test/coach?code=abc234")).toEqual({ role: "coach", code: "ABC234" });
  });
  it("parses a rider link", () => {
    expect(parseJoinParams("https://x.test/rider?code=ABC234")).toEqual({ role: "rider", code: "ABC234" });
  });
  it("returns null when the code is missing or invalid", () => {
    expect(parseJoinParams("https://x.test/rider")).toBeNull();
    expect(parseJoinParams("https://x.test/rider?code=ABC")).toBeNull();
  });
  it("returns null for an unknown path", () => {
    expect(parseJoinParams("https://x.test/admin?code=ABC234")).toBeNull();
  });
});
