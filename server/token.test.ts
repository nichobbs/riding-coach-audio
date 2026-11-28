import { describe, it, expect } from "vitest";
import { createToken, type ServerEnv } from "./token";
import { app } from "./index";

const env: ServerEnv = { apiKey: "devkey", apiSecret: "devsecret-devsecret-devsecret-12345", passcode: "letmein" };
const bindings = {
  LIVEKIT_API_KEY: env.apiKey,
  LIVEKIT_API_SECRET: env.apiSecret,
  LESSON_PASSCODE: env.passcode,
  LIVEKIT_URL: "wss://example.livekit.test",
};

function claims(token: string) {
  const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(payload));
}

const post = (body: unknown) =>
  app.request(
    "/api/token",
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    bindings,
  );

describe("createToken", () => {
  it("lets a coach publish", async () => {
    const c = claims(await createToken({ role: "coach", room: "r1", identity: "coach" }, env));
    expect(c.video.canPublish).toBe(true);
    expect(c.video.room).toBe("r1");
  });
  it("lets a rider subscribe but not publish", async () => {
    const c = claims(await createToken({ role: "rider", room: "r1", identity: "rider-1" }, env));
    expect(c.video.canPublish).toBe(false);
    expect(c.video.canSubscribe).toBe(true);
    expect(c.video.room).toBe("r1");
  });
});

describe("POST /api/token", () => {
  it("returns token and url for the right passcode", async () => {
    const res = await post({ role: "rider", room: "r1", passcode: "letmein", identity: "rider-1" });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { token: string; url: string };
    expect(json.url).toBe("wss://example.livekit.test");
    expect(claims(json.token).video.canPublish).toBe(false);
  });
  it("rejects a wrong passcode with 403", async () => {
    const res = await post({ role: "coach", room: "r1", passcode: "nope", identity: "c" });
    expect(res.status).toBe(403);
  });
  it("rejects a missing role with 400", async () => {
    const res = await post({ room: "r1", passcode: "letmein", identity: "c" });
    expect(res.status).toBe(400);
  });
});

describe("identity safety", () => {
  it("never lets a rider take the coach identity", async () => {
    const c = claims(await createToken({ role: "rider", room: "r1", identity: "coach" }, env));
    expect(c.sub).toBe("rider-coach");
  });
  it("always gives the coach the fixed identity", async () => {
    const c = claims(await createToken({ role: "coach", room: "r1", identity: "whoever" }, env));
    expect(c.sub).toBe("coach");
  });
});
