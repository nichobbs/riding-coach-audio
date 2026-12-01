import { AccessToken, TrackSource } from "livekit-server-sdk";

export type Role = "coach" | "rider";
export type ServerEnv = { apiKey: string; apiSecret: string };

export async function createToken(
  opts: { role: Role; room: string; identity: string; name: string },
  env: ServerEnv,
): Promise<string> {
  const at = new AccessToken(env.apiKey, env.apiSecret, {
    identity: `${opts.role}-${opts.identity}`,
    name: opts.name,
    ttl: "4h",
  });
  at.addGrant({
    roomJoin: true,
    room: opts.room,
    canPublish: true,
    canPublishSources: [TrackSource.MICROPHONE],
    canUpdateOwnMetadata: opts.role === "coach",
    canSubscribe: true,
    canPublishData: false,
  });
  return at.toJwt();
}
