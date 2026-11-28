export type JoinParams = { role: "coach" | "rider"; room: string; passcode: string };

export function parseJoinParams(url: string): JoinParams | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const role = u.pathname.replace(/^\/+|\/+$/g, "");
  if (role !== "coach" && role !== "rider") return null;
  const room = u.searchParams.get("room");
  const passcode = u.searchParams.get("key");
  if (!room || !passcode) return null;
  return { role, room, passcode };
}
