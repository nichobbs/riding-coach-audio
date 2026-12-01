export type KVLike = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
};

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 symbols, no 0/1/I/O
const CODE_LENGTH = 6;
const TTL_SECONDS = 12 * 60 * 60;

export function generateCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join(""); // 256 % 32 === 0: unbiased
}

export function normalizeCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  return code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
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
