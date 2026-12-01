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
  it("parses a coach link with a lowercase code and a name", () => {
    expect(parseJoinParams("https://x.test/coach?code=abc234&name=Sam%20L")).toEqual({ role: "coach", code: "ABC234", name: "Sam L" });
  });
  it("parses a rider link", () => {
    expect(parseJoinParams("https://x.test/rider?code=ABC234&name=Jo")).toEqual({ role: "rider", code: "ABC234", name: "Jo" });
  });
  it("returns null when the name is missing, blank or too long", () => {
    expect(parseJoinParams("https://x.test/rider?code=ABC234")).toBeNull();
    expect(parseJoinParams("https://x.test/rider?code=ABC234&name=%20")).toBeNull();
    expect(parseJoinParams("https://x.test/rider?code=ABC234&name=" + "x".repeat(31))).toBeNull();
  });
  it("returns null when the code is missing or invalid", () => {
    expect(parseJoinParams("https://x.test/rider?name=Jo")).toBeNull();
    expect(parseJoinParams("https://x.test/rider?code=ABC&name=Jo")).toBeNull();
  });
  it("returns null for an unknown path", () => {
    expect(parseJoinParams("https://x.test/admin?code=ABC234&name=Jo")).toBeNull();
  });
});
