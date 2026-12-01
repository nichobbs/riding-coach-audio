import { RoomServiceClient } from "livekit-server-sdk";

type Participants = { listParticipants(room: string): Promise<{ identity: string }[]> };

/** Identities of connected coaches; an unknown room or failed lookup counts as "none" (fail open). */
export async function coachIdentitiesFrom(client: Participants, room: string): Promise<string[]> {
  try {
    return (await client.listParticipants(room)).map((p) => p.identity).filter((id) => id.startsWith("coach-"));
  } catch {
    return [];
  }
}

export function listLiveCoaches(
  room: string,
  env: { LIVEKIT_URL: string; LIVEKIT_API_KEY: string; LIVEKIT_API_SECRET: string },
): Promise<string[]> {
  const host = env.LIVEKIT_URL.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
  return coachIdentitiesFrom(new RoomServiceClient(host, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET), room);
}
