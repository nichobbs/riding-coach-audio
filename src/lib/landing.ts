import { normalizeCode } from "../../shared/code";

export function shareLink(origin: string, code: string): string {
  return `${origin}/?code=${code}`;
}

export function joinTarget(role: "coach" | "rider", input: string): string | null {
  const code = normalizeCode(input);
  return code ? `/${role}?code=${code}` : null;
}
