import { describe, it, expect } from "vitest";
import { parseJoinParams } from "./joinParams";

describe("parseJoinParams", () => {
  it("parses a coach link", () => {
    expect(parseJoinParams("https://x.test/coach?room=lesson1&key=abc")).toEqual({ role: "coach", room: "lesson1", passcode: "abc" });
  });
  it("parses a rider link", () => {
    expect(parseJoinParams("https://x.test/rider?room=lesson1&key=abc")).toEqual({ role: "rider", room: "lesson1", passcode: "abc" });
  });
  it("returns null when key is missing", () => {
    expect(parseJoinParams("https://x.test/rider?room=lesson1")).toBeNull();
  });
  it("returns null for an unknown path", () => {
    expect(parseJoinParams("https://x.test/admin?room=a&key=b")).toBeNull();
  });
  it("returns null when room is missing", () => {
    expect(parseJoinParams("https://x.test/coach?key=abc")).toBeNull();
  });
});
