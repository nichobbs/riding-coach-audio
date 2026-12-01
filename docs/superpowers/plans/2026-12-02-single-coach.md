# Single Coach Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** One coach per session, with switch-to-rider and become-coach.
**Architecture:** Worker checks live participants before issuing a coach token; client keeps a stable coach identity and adds the two switch buttons.
**Tech Stack:** TypeScript, Hono, livekit-server-sdk `RoomServiceClient`, Vitest.
**Spec:** `docs/superpowers/specs/2026-12-02-single-coach-design.md`

## Global Constraints
- 409 body `{ "error": "coach_taken" }`; client message "Someone is already coaching. Join as a rider instead."; localStorage key `coachId:<CODE>`; Worker-compatible code only.

## Review Focus
- A second person requesting coach while one is connected gets 409.
- The connected coach re-requesting with her own identity (refresh) is allowed.
- Riders are never blocked by an existing coach.
- Lookup failure does not block a coach.
- "Become coach" is disabled while any coach-identity participant is connected.

### Task 1: Server coach check
**Files:** Modify `server/index.ts`, `server/token.test.ts`; Create `server/livekitAdmin.ts`
**Interfaces:** `type Deps = { listCoachIdentities(room: string, env: Bindings): Promise<string[]> }`; `createApp(deps: Deps): Hono`; `export const app = createApp(liveDeps)` where `liveDeps` lives in `server/livekitAdmin.ts` and queries `RoomServiceClient(https host from LIVEKIT_URL, key, secret).listParticipants(room)`, returning identities starting `coach-`, and `[]` on any error.
- [ ] Tests (use `createApp` with fakes): coach request 409 when `["coach-zzz"]` present and requested identity differs; 200 when the connected identity equals `coach-<identity>`; 200 for riders with a coach present; 200 for coach when none present; 200 for coach when `listCoachIdentities` resolves `[]` after a rejected lookup (liveDeps swallowing errors is covered by a unit test that passes a throwing client). Existing tests switch to `createApp` with a no-coaches fake. Run, expect FAIL. Implement. Run, PASS. Commit.

### Task 2: Client identity, errors, switch buttons
**Files:** Create `src/lib/coachIdentity.ts`, `src/lib/coachIdentity.test.ts`, `src/lib/roleSwitch.ts`, `src/lib/roleSwitch.test.ts`; Modify `src/lib/livekit.ts`, `src/screens/coach.ts`, `src/screens/rider.ts`
**Interfaces:** `getCoachId(storage: Pick<Storage, "getItem" | "setItem"> | null, code: string): string` (creates and stores a random id once per code; random id when storage unavailable); `canBecomeCoach(identities: string[]): boolean` (true when none starts with `coach-`); `fetchToken` maps 409 to Error("Someone is already coaching. Join as a rider instead.").
- [ ] Tests: `getCoachId` returns the same id on repeated calls with the same storage and different ids for different codes, and works with `null` storage; `canBecomeCoach` false when any `coach-` identity present, true for riders only or empty. Run FAIL, implement, PASS.
- [ ] Wire: coach screen uses `getCoachId(localStorage, code)` as the identity, adds "Switch to rider" (ends lesson, disconnects, navigates to `/rider?code=&name=`), and on the coach-taken error shows the message with a "Join as rider" link; rider screen adds "Become coach" (disabled while `!canBecomeCoach(remote identities)`, updated on the existing 250 ms tick) that navigates to `/coach?code=&name=`. Run `npx tsc --noEmit`, `npx vitest run`, `npm run build`; expect clean. Commit.
