import { describe, it, expect } from "vitest";
import { getCoachId } from "./coachIdentity";

function memStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("getCoachId", () => {
  it("returns the same id for the same code", () => {
    const st = memStorage();
    expect(getCoachId(st, "ABC234")).toBe(getCoachId(st, "ABC234"));
  });
  it("returns different ids for different codes", () => {
    const st = memStorage();
    expect(getCoachId(st, "ABC234")).not.toBe(getCoachId(st, "XYZ234"));
  });
  it("stores under coachId:<CODE>", () => {
    const st = memStorage();
    const id = getCoachId(st, "ABC234");
    expect(st.getItem("coachId:ABC234")).toBe(id);
  });
  it("still returns an id when storage is unavailable", () => {
    expect(getCoachId(null, "ABC234")).toMatch(/^[a-z0-9]{6,}$/);
  });
});
