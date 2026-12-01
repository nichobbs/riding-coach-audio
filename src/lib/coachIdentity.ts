const randomId = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");

/** A stable coach id per session code, so a refresh or reconnect keeps the coach's seat. */
export function getCoachId(storage: Pick<Storage, "getItem" | "setItem"> | null, code: string): string {
  const key = "coachId:" + code;
  try {
    const existing = storage?.getItem(key);
    if (existing) return existing;
    const id = randomId();
    storage?.setItem(key, id);
    return id;
  } catch {
    return randomId();
  }
}
