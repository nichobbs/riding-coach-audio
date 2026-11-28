import { describe, it, expect } from "vitest";
import { createVoiceGate } from "./voiceGate";

describe("createVoiceGate", () => {
  it("opens when probability reaches the threshold", () => {
    const g = createVoiceGate({ hangoverMs: 600, threshold: 0.5 });
    expect(g.update(0.1, 0)).toBe(false);
    expect(g.update(0.5, 100)).toBe(true);
  });
  it("stays open for the hangover after speech stops, then closes", () => {
    const g = createVoiceGate({ hangoverMs: 600, threshold: 0.5 });
    g.update(0.9, 0);
    expect(g.update(0.1, 300)).toBe(true);
    expect(g.update(0.1, 599)).toBe(true);
    expect(g.update(0.1, 601)).toBe(false);
  });
  it("re-extends the hangover when speech resumes inside it", () => {
    const g = createVoiceGate({ hangoverMs: 600, threshold: 0.5 });
    g.update(0.9, 0);
    g.update(0.9, 500);
    expect(g.update(0.1, 1000)).toBe(true);
    expect(g.update(0.1, 1101)).toBe(false);
  });
  it("applies a new threshold on the next update", () => {
    const g = createVoiceGate({ hangoverMs: 600, threshold: 0.5 });
    expect(g.update(0.6, 0)).toBe(true);
    g.setThreshold(0.8);
    expect(g.update(0.6, 2000)).toBe(false);
  });
});
