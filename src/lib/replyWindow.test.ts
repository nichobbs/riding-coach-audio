import { describe, it, expect } from "vitest";
import { createReplyWindow } from "./replyWindow";

const u = (coachSpeaking: boolean, nowMs: number, eligible = true, windowMs = 5000) =>
  ({ coachSpeaking, eligible, windowMs, nowMs });

describe("createReplyWindow", () => {
  it("is closed initially", () => {
    expect(createReplyWindow().update(u(false, 0))).toBe(false);
  });
  it("opens when the coach stops speaking and closes after the window", () => {
    const w = createReplyWindow();
    expect(w.update(u(true, 0))).toBe(false);
    expect(w.update(u(false, 1000))).toBe(true);
    expect(w.update(u(false, 5999))).toBe(true);
    expect(w.update(u(false, 6001))).toBe(false);
  });
  it("closes immediately when the coach speaks again", () => {
    const w = createReplyWindow();
    w.update(u(true, 0));
    expect(w.update(u(false, 1000))).toBe(true);
    expect(w.update(u(true, 2000))).toBe(false);
    expect(w.update(u(false, 3000))).toBe(true);
  });
  it("never opens when not eligible", () => {
    const w = createReplyWindow();
    w.update(u(true, 0, false));
    expect(w.update(u(false, 1000, false))).toBe(false);
  });
  it("closes when eligibility is lost while open", () => {
    const w = createReplyWindow();
    w.update(u(true, 0));
    expect(w.update(u(false, 1000))).toBe(true);
    expect(w.update(u(false, 1500, false))).toBe(false);
  });
});
