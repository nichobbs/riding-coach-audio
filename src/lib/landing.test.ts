import { describe, it, expect } from "vitest";
import { shareLink, joinTarget } from "./landing";

describe("shareLink", () => {
  it("builds a link that prefills the code", () => {
    expect(shareLink("https://x.test", "ABC234")).toBe("https://x.test/?code=ABC234");
  });
});

describe("joinTarget", () => {
  it("routes a messy code and a name to the chosen role", () => {
    expect(joinTarget("coach", " abc-234 ", " Sam L ")).toBe("/coach?code=ABC234&name=Sam%20L");
    expect(joinTarget("rider", "abc234", "Jo")).toBe("/rider?code=ABC234&name=Jo");
  });
  it("returns null for an invalid code or a blank or too-long name", () => {
    expect(joinTarget("rider", "ABC", "Jo")).toBeNull();
    expect(joinTarget("rider", "ABC234", "  ")).toBeNull();
    expect(joinTarget("rider", "ABC234", "x".repeat(31))).toBeNull();
  });
});
