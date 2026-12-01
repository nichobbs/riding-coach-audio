import { normalizeCode } from "../../shared/code";

export { normalizeCode };
export type JoinParams = { role: "coach" | "rider"; code: string };

export function parseJoinParams(url: string): JoinParams | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const role = u.pathname.replace(/^\/+|\/+$/g, "");
  if (role !== "coach" && role !== "rider") return null;
  const code = normalizeCode(u.searchParams.get("code") ?? "");
  return code ? { role, code } : null;
}
