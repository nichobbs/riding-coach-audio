import { Hono } from "hono";
import { createToken, type Role } from "./token";
import { normalizeName } from "../shared/name";
import { createSession, normalizeCode, sessionExists, type KVLike } from "./sessions";

export type Bindings = {
  LIVEKIT_API_KEY: string;
  LIVEKIT_API_SECRET: string;
  LIVEKIT_URL: string;
  SESSIONS: KVLike;
  LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> };
};

export const app = new Hono<{ Bindings: Bindings }>();

app.use("/api/*", async (c, next) => {
  const key = c.req.header("cf-connecting-ip") ?? "unknown";
  if (c.env.LIMITER && !(await c.env.LIMITER.limit({ key })).success) {
    return c.json({ error: "too many requests" }, 429);
  }
  await next();
});

app.post("/api/session", async (c) => {
  const code = await createSession(c.env.SESSIONS);
  return c.json({ code });
});

app.post("/api/token", async (c) => {
  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "bad request" }, 400);
  }
  const { role, code, identity } = body;
  const name = typeof body.name === "string" ? normalizeName(body.name) : null;
  const normalized = typeof code === "string" ? normalizeCode(code) : null;
  if ((role !== "coach" && role !== "rider") || !normalized || typeof identity !== "string" || !identity || !name) {
    return c.json({ error: "bad request" }, 400);
  }
  if (!(await sessionExists(c.env.SESSIONS, normalized))) {
    return c.json({ error: "session not found" }, 404);
  }
  const token = await createToken(
    { role: role as Role, room: normalized, identity, name },
    { apiKey: c.env.LIVEKIT_API_KEY, apiSecret: c.env.LIVEKIT_API_SECRET },
  );
  return c.json({ token, url: c.env.LIVEKIT_URL });
});

export default app;
