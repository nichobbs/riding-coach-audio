import { describe, it, expect } from "vitest";
import {
  defaultTalkState, encodeState, decodeState, isAddressed, riderMicMode,
  coachTrackPermissions, riderTrackPermissions, type TalkState,
} from "./talkState";

const base = (over: Partial<TalkState> = {}): TalkState => ({ ...defaultTalkState(), ...over });

describe("encode/decode", () => {
  it("round trips a populated state", () => {
    const s = base({ to: ["rider-a", "rider-b"], group: true, windowSec: 8, noReply: ["rider-c"], open: ["rider-a"] });
    expect(decodeState(encodeState(s))).toEqual(s);
  });
  it("round trips the default state", () => {
    expect(decodeState(encodeState(defaultTalkState()))).toEqual(defaultTalkState());
  });
  it("falls back to defaults for missing attributes", () => {
    expect(decodeState({})).toEqual({ to: "all", group: false, windowSec: 5, noReply: [], open: [] });
  });
  it("treats a bad window as the default", () => {
    expect(decodeState({ win: "abc" }).windowSec).toBe(5);
  });
});

describe("isAddressed", () => {
  it("is true for everyone when to=all or group", () => {
    expect(isAddressed(base(), "rider-a")).toBe(true);
    expect(isAddressed(base({ to: ["rider-b"], group: true }), "rider-a")).toBe(true);
  });
  it("is true only for listed riders otherwise", () => {
    const s = base({ to: ["rider-a"] });
    expect(isAddressed(s, "rider-a")).toBe(true);
    expect(isAddressed(s, "rider-b")).toBe(false);
  });
});

describe("riderMicMode", () => {
  it("defaults to reply-window", () => {
    expect(riderMicMode(base(), "rider-a")).toBe("reply-window");
  });
  it("is open in group mode or when listed in open", () => {
    expect(riderMicMode(base({ group: true }), "rider-a")).toBe("open");
    expect(riderMicMode(base({ open: ["rider-a"] }), "rider-a")).toBe("open");
  });
  it("is off when replies are disallowed", () => {
    expect(riderMicMode(base({ noReply: ["rider-a"] }), "rider-a")).toBe("off");
  });
  it("lets open win over noReply", () => {
    expect(riderMicMode(base({ noReply: ["rider-a"], open: ["rider-a"] }), "rider-a")).toBe("open");
  });
});

describe("track permissions", () => {
  it("coach track goes to all when to=all or group, else to the listed riders", () => {
    expect(coachTrackPermissions(base())).toEqual({ all: true, allowed: [] });
    expect(coachTrackPermissions(base({ to: ["rider-a"], group: true }))).toEqual({ all: true, allowed: [] });
    expect(coachTrackPermissions(base({ to: ["rider-a"] }))).toEqual({ all: false, allowed: ["rider-a"] });
  });
  it("rider track goes to everyone in group mode, else only to coaches", () => {
    expect(riderTrackPermissions(base({ group: true }), ["coach-x"])).toEqual({ all: true, allowed: [] });
    expect(riderTrackPermissions(base(), ["coach-x"])).toEqual({ all: false, allowed: ["coach-x"] });
  });
});
