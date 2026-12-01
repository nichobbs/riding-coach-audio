# Two-way Audio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Names, coach targeting, reply windows, per-rider talk-back control and group mode.
**Architecture:** Pure state/decision modules (tested) drive thin browser glue. Coach state travels in LiveKit participant attributes; routing uses publisher-side track subscription permissions.
**Tech Stack:** TypeScript, livekit-client, livekit-server-sdk, Vitest.
**Spec:** `docs/superpowers/specs/2026-12-02-two-way-audio-design.md`

## Global Constraints
- Name 1-30 chars after trim. Reply window default 5 s. Attribute keys: `to`, `group`, `win`, `noreply`, `open`. Riders may publish MICROPHONE only. Worker-compatible server code.

## Review Focus
- Rider cannot publish camera or screen; both roles may publish microphone.
- Rider not addressed by the coach never opens a reply window.
- Name missing or over 30 chars is rejected (400).
- Coach speaking again closes an open reply window immediately.
- Riders joining mid-lesson while specific recipients are selected hear nothing until selected.

### Task 1: Names and grants on the server
**Files:** Modify `server/token.ts`, `server/index.ts`, `server/token.test.ts`
**Interfaces:** `createToken(opts: { role; room; identity; name: string }, env)`; token carries `name`; both roles `canPublish: true` with `canPublishSources: [TrackSource.MICROPHONE]`; coach `canUpdateOwnMetadata: true`, rider false. `/api/token` body gains `name` (400 if missing, blank after trim, or over 30 chars).
- [ ] Update tests: coach and rider claims have `canPublish` true and publish sources limited to microphone, name present, coach has canUpdateOwnMetadata and rider not; missing name 400; 31-char name 400; padded name is trimmed. Run, expect FAIL. Implement. Run, PASS. Commit.

### Task 2: Talk state module
**Files:** Create `src/lib/talkState.ts`, `src/lib/talkState.test.ts`
**Interfaces:** `type TalkState = { to: "all" | string[]; group: boolean; windowSec: number; noReply: string[]; open: string[] }`; `defaultTalkState(): TalkState`; `encodeState(s: TalkState): Record<string, string>`; `decodeState(attrs: Record<string, string | undefined>): TalkState`; `isAddressed(s: TalkState, id: string): boolean` (group or to=all or listed); `riderMicMode(s: TalkState, id: string): "open" | "reply-window" | "off"`; `coachTrackPermissions(s: TalkState): { all: boolean; allowed: string[] }`; `riderTrackPermissions(s: TalkState, coachIds: string[]): { all: boolean; allowed: string[] }`.
- [ ] Tests: encode/decode round trip incl. empty lists and defaults on missing attrs (window 5); isAddressed cases; riderMicMode: group or in `open` gives "open", in `noReply` gives "off", else "reply-window" (open wins over noReply); coach permissions all when to=all or group, else the list; rider permissions all in group, else the coach ids. Run FAIL, implement, PASS, commit.

### Task 3: Reply window module
**Files:** Create `src/lib/replyWindow.ts`, `src/lib/replyWindow.test.ts`
**Interfaces:** `createReplyWindow(): { update(input: { coachSpeaking: boolean; eligible: boolean; windowMs: number; nowMs: number }): boolean }` returns whether the window is open.
- [ ] Tests: closed initially; coach speaking then silent opens it, stays open until windowMs elapsed then closes; coach speaking again during the window closes it immediately; not eligible never opens; ineligible while open closes it. Run FAIL, implement, PASS, commit.

### Task 4: Join flow with names
**Files:** Modify `src/lib/joinParams.ts(+test)`, `src/lib/landing.ts(+test)`, `src/lib/livekit.ts`, `src/screens/landing.ts`, `src/main.ts`
**Interfaces:** `parseJoinParams(url): { role; code; name: string } | null` (name required, trimmed, 1-30); `joinTarget(role, code, name): string | null` returns `/role?code=C&name=<encoded>`; `fetchToken(p: { role; code; name }, identity)` sends name.
- [ ] Update tests: parse requires name; joinTarget encodes names with spaces and returns null for blank name or bad code. Run FAIL, implement. Landing gets a name input remembered in localStorage (try/catch) shown above the join buttons ("Enter your name" message); `main.ts` redirects `/coach` or `/rider` links lacking a name to `/?code=<code>`. Run PASS, commit.

### Task 5: Shared gated mic, coach screen
**Files:** Create `src/audio/gatedMic.ts`; Modify `src/screens/coach.ts`
**Interfaces:** `startGatedMic(room: Room, opts: { getThreshold(): number; isMuted(): boolean; onOpen?(open: boolean): void }): Promise<{ stop(): Promise<void>; analyser: AnalyserNode }>` (getUserMedia, pipeline, VAD, publish; stop unpublishes and releases everything).
- [ ] Extract the existing coach pipeline logic into `gatedMic.ts`; coach screen uses it. Add to the coach screen: rider list from remote participants with `rider-` identity (name, speaking indicator, Talk-to checkbox, Allow replies checkbox, Open mic checkbox), an "Everyone" control, a group mode switch, a reply window seconds input; on any change build a `TalkState`, `setAttributes(encodeState(...))` and `setTrackSubscriptionPermissions` from `coachTrackPermissions`; recompute on participant join/leave; attach incoming rider audio and call `room.startAudio()`. Run `npx tsc --noEmit` and `npx vitest run`; expect clean. Commit.

### Task 6: Rider screen
**Files:** Modify `src/screens/rider.ts`
- [ ] Rider reads coach attributes (`ParticipantAttributesChanged`, first coach by identity), shows who the coach is talking to; applies `riderTrackPermissions`; uses `riderMicMode`: in `reply-window`, a 250 ms tick feeds `createReplyWindow` (coachSpeaking from the coach's `isSpeaking`, eligible = addressed and mode is reply-window and not muted) and toggles `setMicrophoneEnabled` with echo cancellation and noise suppression, showing "Reply to coach (Ns)"; in `open` mode starts `startGatedMic`, stopping it when the mode changes; a Mute button disables all rider mic use; attach other riders' audio in group mode. Run `npx tsc --noEmit` and `npx vitest run`; expect clean. Commit.

### Task 7: Docs and checks
**Files:** Modify `README.md`
- [ ] Document names, targeting, reply windows, group mode; add checklist items: Bluetooth route-switch delay at reply window start, riders not addressed hear nothing, group mode with 3 phones, coach speaking again cancels the window, mic indicator released after window on iOS. Run `npm run build` and `npx vitest run`; expect clean. Commit.
