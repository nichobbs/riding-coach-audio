# Sessions and Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Self-service sessions with a 6-character code and a landing page, replacing the shared passcode.
**Architecture:** Hono Worker gains KV-backed sessions and a rate limiter; client gains a landing screen and code-based join.
**Tech Stack:** TypeScript, Hono, Cloudflare KV, Vitest.
**Spec:** `docs/superpowers/specs/2026-12-01-sessions-landing-design.md`

## Global Constraints
- Code alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, length 6; KV TTL 43200 s; rate limit 20/60 s per IP; Worker-compatible code only.

## Review Focus
- Lowercase or spaced code input still joins.
- Unknown code returns 404 and the client says "session not found".
- Rider token cannot publish; coach token can.
- Rate limiter rejection returns 429.

### Task 1: Session store
**Files:** Create `server/sessions.ts`; Test `server/sessions.test.ts`
**Interfaces:** Produces `generateCode(): string`, `normalizeCode(input: string): string | null`, `createSession(kv: KVLike): Promise<string>`, `sessionExists(kv: KVLike, code: string): Promise<boolean>`, `type KVLike = { get(key: string): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void> }`.
- [ ] Failing tests with an in-memory `KVLike`: `generateCode` is 6 chars from the alphabet; `normalizeCode(" ab c-234 ")` returns "ABC234"; wrong length or bad chars returns null; `createSession` stores `s:<code>` with `expirationTtl: 43200` and `sessionExists` is true; `createSession` retries when the first generated code already exists (inject by stubbing `crypto.getRandomValues` sequence is overkill, so accept an optional `gen` param defaulting to `generateCode`).
- [ ] Run `npx vitest run server/sessions`, expect FAIL. Implement. Run, expect PASS. Commit.

### Task 2: Server routes
**Files:** Modify `server/index.ts`, `server/token.ts`, `server/token.test.ts`
**Interfaces:** Consumes Task 1. `Bindings` becomes `{ LIVEKIT_API_KEY; LIVEKIT_API_SECRET; LIVEKIT_URL; SESSIONS: KVLike; LIMITER: { limit(o: { key: string }): Promise<{ success: boolean }> } }`. `createToken` identity: coach `coach-<identity>`, rider `rider-<identity>`; `ServerEnv` drops `passcode`; `passcodeMatches` deleted.
- [ ] Update tests: `POST /api/session` returns 200 with a code that `sessionExists`; `POST /api/token` with unknown code returns 404; coach token canPublish true with sub starting `coach-`; rider canPublish false, sub starting `rider-`; lowercase code with spaces works; limiter returning `{success:false}` yields 429 on both routes; missing role yields 400.
- [ ] Run, expect FAIL. Implement. Run, expect PASS. Commit.

### Task 3: Client join model
**Files:** Modify `src/lib/joinParams.ts(+test)`, `src/lib/roles.ts(+test)`, `src/lib/livekit.ts`, `src/screens/coach.ts`, `src/screens/rider.ts`
**Interfaces:** `parseJoinParams(url): { role: "coach" | "rider"; code: string } | null` for `/coach?code=` and `/rider?code=` (code normalised with the same alphabet rule, duplicated as a client-side `normalizeCode`); `isCoachIdentity(id) = id.startsWith("coach-")`; `fetchToken(p, identity)` posts `{role, code, identity}` and maps 404 to Error("Session not found. Check the code.") and 429 to Error("Too many attempts, try again shortly.").
- [ ] Update tests: parse valid coach/rider links with lowercase code; missing code null; bad code null; `isCoachIdentity("coach-ab")` true, `"rider-coach"` false.
- [ ] Run, expect FAIL. Implement, update screens to the new params. Run, expect PASS. Commit.

### Task 4: Landing page, wiring, config, docs
**Files:** Create `src/screens/landing.ts`; Modify `src/main.ts`, `wrangler.jsonc`, `.dev.vars.example`, `README.md`
- [ ] `mountLanding(root, prefillCode)`: Create session button calls `POST /api/session`, shows the code, a "Copy link" button (`/?code=<code>`), and join buttons; Join form: code input, "Join as rider" and "Join as coach" navigate to `/rider?code=` or `/coach?code=` after client-side `normalizeCode`, showing "Enter the 6-character code" on bad input.
- [ ] `main.ts`: `/` mounts landing with `?code` prefill; `/coach` and `/rider` as before.
- [ ] `wrangler.jsonc`: add `kv_namespaces: [{ "binding": "SESSIONS" }]` and `ratelimits: [{ "name": "LIMITER", "namespace_id": "1001", "simple": { "limit": 20, "period": 60 } }]`; remove `LESSON_PASSCODE` from `.dev.vars.example` and README, document the new flow and the KV fallback.
- [ ] Run `npm run build` and `npx vitest run`; expect clean typecheck, build and all tests passing. Commit.
