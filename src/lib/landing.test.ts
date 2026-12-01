import { describe, it, expect } from "vitest";
import { shareLink, joinTarget } from "./landing";

describe("shareLink", () => {
  it("builds a link that prefills the code", () => {
    expect(shareLink("https://x.test", "ABC234")).toBe("https://x.test/?code=ABC234");
  });
});

describe("joinTarget", () => {
  it("routes a messy code to the chosen role", () => {
    expect(joinTarget("coach", " abc-234 ")).toBe("/coach?code=ABC234");
    expect(joinTarget("rider", "abc234")).toBe("/rider?code=ABC234");
  });
  it("returns null for an invalid code", () => {
    expect(joinTarget("rider", "ABC")).toBeNull();
  });
});
