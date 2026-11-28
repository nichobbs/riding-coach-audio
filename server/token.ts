import { AccessToken } from "livekit-server-sdk";

export type Role = "coach" | "rider";
export type ServerEnv = { apiKey: string; apiSecret: string; passcode: string };

export async function createToken(
  opts: { role: Role; room: string; identity: string },
  env: ServerEnv,
): Promise<string> {
  const at = new AccessToken(env.apiKey, env.apiSecret, {
    identity: opts.role === "coach" ? "coach" : "rider-" + opts.identity,
    ttl: "4h",
  });
  at.addGrant({
    roomJoin: true,
    room: opts.room,
    canPublish: opts.role === "coach",
    canSubscribe: true,
    canPublishData: false,
  });
  return at.toJwt();
}

// Constant-time string compare via equal-length digests (portable: Workers and Node).
export async function passcodeMatches(given: string, expected: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(given)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
