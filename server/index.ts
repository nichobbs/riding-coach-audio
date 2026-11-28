import { Hono } from "hono";
import { createToken, passcodeMatches, type Role } from "./token";

export type Bindings = {
  LIVEKIT_API_KEY: string;
  LIVEKIT_API_SECRET: string;
  LIVEKIT_URL: string;
  LESSON_PASSCODE: string;
};

export const app = new Hono<{ Bindings: Bindings }>();

app.post("/api/token", async (c) => {
  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "bad request" }, 400);
  }
  const { role, room, passcode, identity } = body;
  if ((role !== "coach" && role !== "rider") || typeof room !== "string" || !room ||
      typeof passcode !== "string" || typeof identity !== "string" || !identity) {
    return c.json({ error: "bad request" }, 400);
  }
  if (!(await passcodeMatches(passcode, c.env.LESSON_PASSCODE))) {
    return c.json({ error: "forbidden" }, 403);
  }
  const token = await createToken(
    { role: role as Role, room, identity },
    { apiKey: c.env.LIVEKIT_API_KEY, apiSecret: c.env.LIVEKIT_API_SECRET, passcode: c.env.LESSON_PASSCODE },
  );
  return c.json({ token, url: c.env.LIVEKIT_URL });
});

export default app;
