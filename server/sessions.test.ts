import { describe, it, expect } from "vitest";
import { generateCode, normalizeCode, createSession, sessionExists, type KVLike } from "./sessions";

function memKV() {
  const store = new Map<string, string>();
  const puts: { key: string; ttl?: number }[] = [];
  const kv: KVLike = {
    get: async (k) => store.get(k) ?? null,
    put: async (k, v, o) => {
      store.set(k, v);
      puts.push({ key: k, ttl: o?.expirationTtl });
    },
  };
  return { kv, puts, store };
}

describe("generateCode", () => {
  it("is 6 chars from the safe alphabet", () => {
    for (let i = 0; i < 200; i++) expect(generateCode()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  });
});

describe("normalizeCode", () => {
  it("uppercases and strips spaces and dashes", () => {
    expect(normalizeCode(" ab c-234 ")).toBe("ABC234");
  });
  it("rejects wrong length or characters", () => {
    expect(normalizeCode("ABC12")).toBeNull();
    expect(normalizeCode("ABC1234")).toBeNull();
    expect(normalizeCode("ABCOI0")).toBeNull();
  });
});

describe("sessions", () => {
  it("stores a session with a 12 hour ttl", async () => {
    const { kv, puts } = memKV();
    const code = await createSession(kv);
    expect(await sessionExists(kv, code)).toBe(true);
    expect(puts[0]).toEqual({ key: "s:" + code, ttl: 43200 });
  });
  it("retries when the generated code is taken", async () => {
    const { kv, store } = memKV();
    store.set("s:AAAAAA", "1");
    const codes = ["AAAAAA", "BBBBBB"];
    const code = await createSession(kv, () => codes.shift()!);
    expect(code).toBe("BBBBBB");
  });
  it("reports an unknown code as missing", async () => {
    const { kv } = memKV();
    expect(await sessionExists(kv, "ZZZZZZ")).toBe(false);
  });
});
