# Riding Coach Audio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A PWA where a riding coach's voice, detected automatically, streams one-way to 1-2 riders' earphones over LiveKit.

**Architecture:** Vite + TypeScript client with two screens (coach, rider) chosen by link. A small Hono token server issues LiveKit JWTs: coach may publish, riders may only subscribe. The coach mic passes through a Web Audio delay (lookahead) and a gain gate driven by a VAD, so word starts are not clipped.

**Tech Stack:** TypeScript, Vite, Vitest, `livekit-client`, `livekit-server-sdk`, Hono (Node), `@ricky0123/vad-web`.

**Spec:** `docs/superpowers/specs/2026-11-29-riding-coach-audio-design.md`

## Global Constraints

- One-way coach to rider audio only. No accounts, recording, chat.
- Access by link with shared secret/passcode; no accounts.
- Works on iOS Safari and Android Chrome as a PWA. Riders tap "Join" to unlock audio. Rider screen requests Screen Wake Lock where supported.
- Opus with DTX and RED enabled on the coach's published track.
- Voice gate hangover 500-700 ms (default 600); lookahead delay 200 ms (default).
- LiveKit server URL is a config value (`LIVEKIT_URL`), so a local server can be substituted later.
- Secrets (`LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LESSON_PASSCODE`) only in server env, never in the client bundle.

## Review Focus

- Wrong or missing passcode: token request is rejected (403), client shows a clear message.
- Rider token must not allow publishing even if the client tries.
- Coach denies mic permission: coach screen shows an error, does not appear "live".
- Rider joins before the coach: shows "Waiting for coach", then audio starts when the coach publishes.
- Coach drops mid-lesson (network): rider shows "Coach reconnecting", resumes without a page reload.
- Constant wind noise holds the gate open: sensitivity slider and manual mute can stop it.
- Rider's audio blocked by browser autoplay policy: Join tap unlocks it; no silent failure.

---

### Task 1: Project scaffold and token server

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.env.example`
- Create: `server/token.ts`, `server/index.ts`
- Test: `server/token.test.ts`

**Interfaces:**
- Produces: `createToken(opts: { role: "coach" | "rider"; room: string; identity: string }, env: ServerEnv): Promise<string>` and `type ServerEnv = { apiKey: string; apiSecret: string; passcode: string }`. HTTP: `POST /api/token` body `{ role, room, passcode, identity }` returns `{ token: string, url: string }`; 403 on wrong passcode, 400 on bad body.

- [ ] **Step 1: Write failing tests** in `server/token.test.ts`: coach token decodes with `video.canPublish === true`; rider token decodes with `canPublish === false` and `canSubscribe === true`; both carry the requested `room`; `POST /api/token` with wrong passcode returns 403 and with missing `role` returns 400.
- [ ] **Step 2: Run** `npx vitest run server` ; expected FAIL (modules missing).
- [ ] **Step 3: Implement** `createToken` using `AccessToken` from `livekit-server-sdk` (`roomJoin: true`, publish/subscribe grants per role, short TTL such as 4 h) and the Hono app in `server/index.ts` exporting `app` for testing. Compare passcode with a constant-time check. Scaffold the Vite/TS/Vitest config as part of this task.
- [ ] **Step 4: Run** `npx vitest run server` ; expected PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: scaffold and LiveKit token server"`

### Task 2: Join link parsing

**Files:**
- Create: `src/lib/joinParams.ts`
- Test: `src/lib/joinParams.test.ts`

**Interfaces:**
- Produces: `parseJoinParams(url: string): { role: "coach" | "rider"; room: string; passcode: string } | null`. Link shape: `/coach?room=<r>&key=<passcode>` and `/rider?room=<r>&key=<passcode>`.

- [ ] **Step 1: Write failing tests**: valid coach link, valid rider link, missing `key` returns null, unknown path returns null, room defaults are not assumed (missing `room` returns null).
- [ ] **Step 2: Run** `npx vitest run src/lib/joinParams` ; expected FAIL.
- [ ] **Step 3: Implement** `parseJoinParams` using `URL`.
- [ ] **Step 4: Run** same command; expected PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: join link parsing"`

### Task 3: Voice gate state machine

**Files:**
- Create: `src/audio/voiceGate.ts`
- Test: `src/audio/voiceGate.test.ts`

**Interfaces:**
- Produces: `createVoiceGate(opts: { hangoverMs: number; threshold: number }): { update(speechProbability: number, nowMs: number): boolean; setThreshold(t: number): void }`. Returns `true` while the gate should be open.

- [ ] **Step 1: Write failing tests**: opens when probability >= threshold; stays open for `hangoverMs` after probability drops below threshold, then closes; re-opens immediately on new speech inside the hangover; `setThreshold` takes effect on the next `update`.
- [ ] **Step 2: Run** `npx vitest run src/audio/voiceGate` ; expected FAIL.
- [ ] **Step 3: Implement** the gate as a closure tracking the last time probability was at or above threshold.
- [ ] **Step 4: Run** same command; expected PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: voice gate with hangover"`

### Task 4: Coach audio pipeline and screen

**Files:**
- Create: `src/audio/coachPipeline.ts`, `src/screens/coach.ts`, `src/lib/livekit.ts`
- Test: `src/audio/coachPipeline.test.ts` (graph wiring with a fake `AudioContext`)

**Interfaces:**
- Consumes: `createVoiceGate`, `parseJoinParams`, `POST /api/token`.
- Produces: `createCoachPipeline(ctx: AudioContext, mic: MediaStream, opts: { lookaheadMs: number }): { output: MediaStreamTrack; setOpen(open: boolean): void; analyser: AnalyserNode }` (mic -> DelayNode(lookahead) -> GainNode gate -> MediaStreamDestination; VAD reads the undelayed mic). `connectAndPublish(track: MediaStreamTrack, token: string, url: string): Promise<Room>` publishing with `dtx: true`, `red: true`.

- [ ] **Step 1: Write failing tests**: `setOpen(false)` sets gate gain to 0, `setOpen(true)` sets it to 1 (ramped over a few ms to avoid clicks); the delay node uses `lookaheadMs / 1000` seconds.
- [ ] **Step 2: Run** `npx vitest run src/audio/coachPipeline` ; expected FAIL.
- [ ] **Step 3: Implement** the pipeline, wire `@ricky0123/vad-web` (`onFrameProcessed` gives speech probability) into `voiceGate`, and build the coach screen: Start/Stop lesson button, level meter from `analyser`, "Transmitting" indicator driven by gate state, listener count, sensitivity slider calling `setThreshold`, manual mute. On `getUserMedia` rejection show "Microphone blocked" and do not connect.
- [ ] **Step 4: Run** unit tests; expected PASS. Manual check on a real phone: speak, confirm riders hear it without clipped first words.
- [ ] **Step 5: Commit** `git commit -m "feat: coach pipeline and screen"`

### Task 5: Rider screen

**Files:**
- Create: `src/screens/rider.ts`, `src/lib/wakeLock.ts`
- Test: `src/lib/wakeLock.test.ts`

**Interfaces:**
- Consumes: `parseJoinParams`, `POST /api/token`, `connectAndPublish`-style room helpers from `src/lib/livekit.ts` (add `connectAsListener(token: string, url: string): Promise<Room>`).
- Produces: `acquireWakeLock(nav: Pick<Navigator, "wakeLock">): Promise<{ release(): Promise<void> } | null>` (returns null when unsupported).

- [ ] **Step 1: Write failing tests**: `acquireWakeLock` returns a handle when supported, returns null (no throw) when `wakeLock` is missing or rejects.
- [ ] **Step 2: Run** `npx vitest run src/lib/wakeLock` ; expected FAIL.
- [ ] **Step 3: Implement** the helper and the rider screen: Join button calls `room.startAudio()` inside the tap handler, then shows "Waiting for coach" until a remote audio track subscribes, then "Listening". Volume slider, connection-quality and "Coach reconnecting" states from `RoomEvent`s, re-acquire wake lock on `visibilitychange`.
- [ ] **Step 4: Run** unit tests; expected PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: rider screen"`

### Task 6: PWA packaging, deploy config, device test checklist

**Files:**
- Create: `public/manifest.webmanifest`, `src/sw.ts` (or Vite PWA plugin config), `README.md`

- [ ] **Step 1: Add** manifest and service worker caching the app shell only (never the token endpoint).
- [ ] **Step 2: Document** env vars, how to create coach/rider links, and a manual test checklist in `README.md`: iOS Safari and Android Chrome as installed PWAs, one-bar mobile and patchy wifi, screen on in foreground, wind noise with a headset mic, rider joins before coach, coach drops and reconnects.
- [ ] **Step 3: Run** `npm run build`; expected: build succeeds, bundle contains no `LIVEKIT_API_SECRET`.
- [ ] **Step 4: Commit** `git commit -m "feat: PWA packaging and docs"`
