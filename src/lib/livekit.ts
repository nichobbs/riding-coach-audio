import { Room, RoomEvent, Track, AudioPresets } from "livekit-client";
import type { JoinParams } from "./joinParams";

export async function fetchToken(p: JoinParams, identity: string): Promise<{ token: string; url: string }> {
  const res = await fetch("/api/token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ role: p.role, room: p.room, passcode: p.passcode, identity }),
  });
  if (res.status === 403) throw new Error("Wrong or missing lesson key");
  if (!res.ok) throw new Error("Could not get a token");
  return res.json();
}

export async function connectAndPublish(track: MediaStreamTrack, token: string, url: string): Promise<Room> {
  const room = new Room();
  await room.connect(url, token);
  await room.localParticipant.publishTrack(track, {
    source: Track.Source.Microphone,
    dtx: true,
    red: true,
    audioPreset: AudioPresets.speech,
  });
  return room;
}

export async function connectAsListener(token: string, url: string): Promise<Room> {
  const room = new Room();
  await room.connect(url, token);
  return room;
}

export { RoomEvent, Track };
