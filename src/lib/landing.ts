import { normalizeCode } from "../../shared/code";
import { normalizeName } from "../../shared/name";

export function shareLink(origin: string, code: string): string {
  return `${origin}/?code=${code}`;
}

export function joinTarget(role: "coach" | "rider", codeInput: string, nameInput: string): string | null {
  const code = normalizeCode(codeInput);
  const name = normalizeName(nameInput);
  return code && name ? `/${role}?code=${code}&name=${encodeURIComponent(name)}` : null;
}
