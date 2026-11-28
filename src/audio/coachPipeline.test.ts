import { describe, it, expect, vi } from "vitest";
import { createCoachPipeline } from "./coachPipeline";

function fakeCtx() {
  const calls = { ramp: [] as number[] };
  const track = { kind: "audio" } as unknown as MediaStreamTrack;
  const delay = { delayTime: { value: 0 }, connect: vi.fn() };
  const gain = {
    gain: { value: 1, setTargetAtTime: vi.fn((v: number) => calls.ramp.push(v)) },
    connect: vi.fn(),
  };
  const analyser = { connect: vi.fn() };
  const ctx = {
    currentTime: 0,
    createMediaStreamSource: vi.fn(() => ({ connect: vi.fn() })),
    createDelay: vi.fn(() => delay),
    createGain: vi.fn(() => gain),
    createAnalyser: vi.fn(() => analyser),
    createMediaStreamDestination: vi.fn(() => ({ stream: { getAudioTracks: () => [track] } })),
  };
  return { ctx: ctx as unknown as AudioContext, delay, gain, analyser, track, calls };
}

describe("createCoachPipeline", () => {
  it("starts closed and delays the signal by the lookahead", () => {
    const f = fakeCtx();
    createCoachPipeline(f.ctx, {} as MediaStream, { lookaheadMs: 200 });
    expect(f.delay.delayTime.value).toBeCloseTo(0.2);
    expect(f.gain.gain.value).toBe(0);
  });
  it("opens and closes the gate with a short ramp", () => {
    const f = fakeCtx();
    const p = createCoachPipeline(f.ctx, {} as MediaStream, { lookaheadMs: 200 });
    p.setOpen(true);
    p.setOpen(false);
    expect(f.calls.ramp).toEqual([1, 0]);
  });
  it("exposes the destination track and an analyser", () => {
    const f = fakeCtx();
    const p = createCoachPipeline(f.ctx, {} as MediaStream, { lookaheadMs: 200 });
    expect(p.output).toBe(f.track);
    expect(p.analyser).toBe(f.analyser);
  });
});
