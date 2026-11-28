import { describe, it, expect } from "vitest";
import { isCoachIdentity } from "./roles";

describe("isCoachIdentity", () => {
  it("is true only for the coach identity", () => {
    expect(isCoachIdentity("coach")).toBe(true);
    expect(isCoachIdentity("rider-ab12")).toBe(false);
    expect(isCoachIdentity("rider-coach")).toBe(false);
  });
});
