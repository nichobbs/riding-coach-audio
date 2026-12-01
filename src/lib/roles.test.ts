import { describe, it, expect } from "vitest";
import { isCoachIdentity } from "./roles";

describe("isCoachIdentity", () => {
  it("is true only for coach- identities", () => {
    expect(isCoachIdentity("coach-ab12")).toBe(true);
    expect(isCoachIdentity("rider-ab12")).toBe(false);
    expect(isCoachIdentity("rider-coach-1")).toBe(false);
  });
});
