import { describe, it, expect, vi } from "vitest";
import { acquireWakeLock } from "./wakeLock";

describe("acquireWakeLock", () => {
  it("returns a releasable handle when supported", async () => {
    const release = vi.fn(async () => {});
    const nav = { wakeLock: { request: vi.fn(async () => ({ release })) } };
    const handle = await acquireWakeLock(nav as never);
    expect(handle).not.toBeNull();
    await handle!.release();
    expect(release).toHaveBeenCalled();
  });
  it("returns null when wakeLock is unsupported", async () => {
    expect(await acquireWakeLock({} as never)).toBeNull();
  });
  it("returns null, not a throw, when the request rejects", async () => {
    const nav = { wakeLock: { request: vi.fn(async () => { throw new Error("denied"); }) } };
    expect(await acquireWakeLock(nav as never)).toBeNull();
  });
});
