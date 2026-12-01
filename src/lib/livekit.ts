import { Room, RoomEvent, Track } from "livekit-client";

export async function fetchToken(
  p: { role: "coach" | "rider"; code: string; name: string },
  identity: string,
): Promise<{ token: string; url: string }> {
  const res = await fetch("/api/token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ role: p.role, code: p.code, name: p.name, identity }),
  });
  if (res.status === 404) throw new Error("Session not found. Check the code.");
  if (res.status === 409) throw new Error("Someone is already coaching. Join as a rider instead.");
  if (res.status === 429) throw new Error("Too many attempts, try again shortly.");
  if (!res.ok) throw new Error("Could not get a token");
  return res.json();
}

export async function connectToRoom(token: string, url: string): Promise<Room> {
  const room = new Room();
  await room.connect(url, token);
  return room;
}

export { RoomEvent, Track };
