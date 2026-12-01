import { CODE_ALPHABET as ALPHABET, CODE_LENGTH, normalizeCode } from "../shared/code";

export { normalizeCode };

export type KVLike = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
};

const TTL_SECONDS = 12 * 60 * 60;

export function generateCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join(""); // 256 % 32 === 0: unbiased
}

export async function createSession(kv: KVLike, gen: () => string = generateCode): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const code = gen();
    if ((await kv.get("s:" + code)) === null) {
      await kv.put("s:" + code, "1", { expirationTtl: TTL_SECONDS });
      return code;
    }
  }
  throw new Error("could not allocate a session code");
}

export async function sessionExists(kv: KVLike, code: string): Promise<boolean> {
  return (await kv.get("s:" + code)) !== null;
}
