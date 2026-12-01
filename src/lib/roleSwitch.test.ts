import { describe, it, expect } from "vitest";
import { canBecomeCoach } from "./roleSwitch";

describe("canBecomeCoach", () => {
  it("is false while any coach is connected", () => {
    expect(canBecomeCoach(["rider-a", "coach-b"])).toBe(false);
  });
  it("is true with only riders or nobody", () => {
    expect(canBecomeCoach(["rider-a"])).toBe(true);
    expect(canBecomeCoach([])).toBe(true);
  });
});
