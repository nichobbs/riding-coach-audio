import { AccessToken } from "livekit-server-sdk";

export type Role = "coach" | "rider";
export type ServerEnv = { apiKey: string; apiSecret: string };

export async function createToken(
  opts: { role: Role; room: string; identity: string },
  env: ServerEnv,
): Promise<string> {
  const at = new AccessToken(env.apiKey, env.apiSecret, {
    identity: `${opts.role}-${opts.identity}`,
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
