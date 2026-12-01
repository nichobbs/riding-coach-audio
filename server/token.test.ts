import { describe, it, expect } from "vitest";
import { createToken, type ServerEnv } from "./token";
import { createApp } from "./index";
import { sessionExists, type KVLike } from "./sessions";

const env: ServerEnv = { apiKey: "devkey", apiSecret: "devsecret-devsecret-devsecret-12345" };

function memKV(): KVLike {
  const s = new Map<string, string>();
  return { get: async (k) => s.get(k) ?? null, put: async (k, v) => void s.set(k, v) };
}

function bindings(over: Record<string, unknown> = {}) {
  return {
    LIVEKIT_API_KEY: env.apiKey,
    LIVEKIT_API_SECRET: env.apiSecret,
    LIVEKIT_URL: "wss://example.livekit.test",
    SESSIONS: memKV(),
    LIMITER: { limit: async () => ({ success: true }) },
    ...over,
  };
}

function claims(token: string) {
  const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(payload));
}

const app = createApp({ listCoachIdentities: async () => [] });

const post = (path: string, body: unknown, b = bindings(), a = app) =>
  a.request(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, b);

describe("createToken", () => {
  it("lets a coach publish microphone only, with name and attribute rights", async () => {
    const c = claims(await createToken({ role: "coach", room: "R1", identity: "ab", name: "Sam" }, env));
    expect(c.video.canPublish).toBe(true);
    expect(c.video.canPublishSources).toEqual(["microphone"]);
    expect(c.video.canUpdateOwnMetadata).toBe(true);
    expect(c.video.room).toBe("R1");
    expect(c.sub).toBe("coach-ab");
    expect(c.name).toBe("Sam");
  });
  it("lets a rider publish microphone only and not update attributes", async () => {
    const c = claims(await createToken({ role: "rider", room: "R1", identity: "coach", name: "Jo" }, env));
    expect(c.video.canPublish).toBe(true);
    expect(c.video.canPublishSources).toEqual(["microphone"]);
    expect(c.video.canUpdateOwnMetadata).not.toBe(true);
    expect(c.video.canSubscribe).toBe(true);
    expect(c.sub).toBe("rider-coach");
    expect(c.name).toBe("Jo");
  });
});

describe("POST /api/session", () => {
  it("creates a session and returns its code", async () => {
    const b = bindings();
    const res = await post("/api/session", {}, b);
    expect(res.status).toBe(200);
    const { code } = (await res.json()) as { code: string };
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    expect(await sessionExists(b.SESSIONS, code)).toBe(true);
  });
  it("returns 429 when rate limited", async () => {
    const b = bindings({ LIMITER: { limit: async () => ({ success: false }) } });
    expect((await post("/api/session", {}, b)).status).toBe(429);
  });
});

describe("POST /api/token", () => {
  async function withSession() {
    const b = bindings();
    const { code } = (await (await post("/api/session", {}, b)).json()) as { code: string };
    return { b, code };
  }
  it("gives a coach token for a known code, tolerating lowercase and spaces", async () => {
    const { b, code } = await withSession();
    const res = await post("/api/token", { role: "coach", code: " " + code.toLowerCase() + " ", identity: "x", name: "Sam" }, b);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { token: string; url: string };
    expect(json.url).toBe("wss://example.livekit.test");
    expect(claims(json.token).video.canPublish).toBe(true);
    expect(claims(json.token).video.room).toBe(code);
  });
  it("gives a rider a microphone-only token", async () => {
    const { b, code } = await withSession();
    const res = await post("/api/token", { role: "rider", code, identity: "x", name: "Jo" }, b);
    const t = claims(((await res.json()) as { token: string }).token);
    expect(t.video.canPublishSources).toEqual(["microphone"]);
    expect(t.name).toBe("Jo");
  });
  it("returns 404 for an unknown code", async () => {
    expect((await post("/api/token", { role: "rider", code: "ZZZZZZ", identity: "x", name: "Jo" })).status).toBe(404);
  });
  it("returns 400 for a missing role", async () => {
    const { b, code } = await withSession();
    expect((await post("/api/token", { code, identity: "x", name: "Jo" }, b)).status).toBe(400);
  });
  it("returns 400 for a missing, blank or over-long name", async () => {
    const { b, code } = await withSession();
    for (const name of [undefined, "   ", "x".repeat(31)]) {
      expect((await post("/api/token", { role: "rider", code, identity: "x", name }, b)).status).toBe(400);
    }
  });
  it("trims the name", async () => {
    const { b, code } = await withSession();
    const res = await post("/api/token", { role: "rider", code, identity: "x", name: "  Jo  " }, b);
    expect(claims(((await res.json()) as { token: string }).token).name).toBe("Jo");
  });
  it("returns 429 when rate limited", async () => {
    const b = bindings({ LIMITER: { limit: async () => ({ success: false }) } });
    expect((await post("/api/token", { role: "rider", code: "ZZZZZZ", identity: "x", name: "Jo" }, b)).status).toBe(429);
  });
});

describe("single coach", () => {
  async function setup(present: string[]) {
    const b = bindings();
    const a = createApp({ listCoachIdentities: async () => present });
    const { code } = (await (await post("/api/session", {}, b, a)).json()) as { code: string };
    return { a, b, code };
  }
  it("refuses a second coach with 409", async () => {
    const { a, b, code } = await setup(["coach-zzz"]);
    const res = await post("/api/token", { role: "coach", code, identity: "new", name: "Sam" }, b, a);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "coach_taken" });
  });
  it("lets the connected coach back in with her own identity", async () => {
    const { a, b, code } = await setup(["coach-zzz"]);
    expect((await post("/api/token", { role: "coach", code, identity: "zzz", name: "Sam" }, b, a)).status).toBe(200);
  });
  it("never blocks riders", async () => {
    const { a, b, code } = await setup(["coach-zzz"]);
    expect((await post("/api/token", { role: "rider", code, identity: "r1", name: "Jo" }, b, a)).status).toBe(200);
  });
  it("lets a coach in when none is connected", async () => {
    const { a, b, code } = await setup([]);
    expect((await post("/api/token", { role: "coach", code, identity: "new", name: "Sam" }, b, a)).status).toBe(200);
  });
});
