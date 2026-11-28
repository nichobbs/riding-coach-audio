# Riding Coach Audio: Design

## Intent
During mounted lessons the coach has to shout to be heard. Build a PWA where the coach speaks normally and 1-2 riders hear her live in their earphones. Riders and coach are hands-free (reins), so transmission is voice-activated, not push-to-talk.

## Goals
- Coach to rider audio, one-way, low latency (target under ~500 ms), intelligible over a weak link.
- Works on iOS and Android via browser/PWA, no app store.
- Joining is one tap from a shared link. Coach is not technical: start lesson is one button.
- Hands-free: coach speech detected automatically and transmitted.

## Non-goals (MVP)
- Rider to coach audio or push-to-talk (later).
- Accounts, recording, chat, native apps, more than ~4 listeners.

## Anti-goals
- Clipped first syllables of instructions (voice detection that cuts off starts of sentences).
- Coach needing to fiddle with settings mid-lesson.
- Audio dying silently with no indication on the rider's screen.

## Constraints
- Arena: mobile coverage about one bar, wifi patchy but probably reachable. Speech over Opus is ~20-30 kbps, so a weak link is workable.
- iOS PWAs cannot reliably keep WebRTC audio alive with the screen locked or the app backgrounded. Riders keep the screen on and app in foreground (use Screen Wake Lock where supported).
- Browsers require a user tap before audio plays, so riders tap "Join" to unlock audio.
- No internet-free mode in MVP.

## Approaches considered
- **A. Hosted LiveKit + PWA (chosen).** Coach publishes a mic track to a LiveKit room, riders subscribe. Opus with DTX and RED. Needs some connectivity but handles reconnection and network switching for free.
- B. LiveKit on a local box (Pi/laptop) for zero-internet use. Same app pointed at a different server URL. Deferred, kept possible by making the server URL a config value.
- C. Bare WebRTC peer to peer. Rejected: rebuilds reconnection logic LiveKit provides, still needs signalling and TURN.

## Design
- **Stack (builder's call, my proposal):** TypeScript, Vite, `livekit-client`, small token endpoint (Node or edge worker). Start on LiveKit Cloud free tier; self-hosting on a VPS is the alternative.
- **Roles via link:** coach link and rider link for a fixed room (or per-lesson room). A shared secret in the URL or a short passcode gates token issuing; no accounts.
- **Coach screen:** large Start/Stop lesson button, live level meter, "transmitting" indicator, listener count, sensitivity slider, manual mute.
- **Voice activation (coach):** client-side VAD (e.g. Silero via `@ricky0123/vad-web`) gates the mic track with a pre-roll buffer or always-on capture so word starts are not clipped, and a hangover (~500-700 ms) so sentences are not chopped. Opus DTX reduces bandwidth during silence. Headset/lav mic recommended for wind and hoof noise; sensitivity slider is the fallback.
- **Rider screen:** one big Join button (unlocks audio), then a calm "Listening" state, volume control, connection quality and reconnecting indicator, wake lock.
- **Reconnect:** rely on LiveKit's automatic reconnect; show clear state to both sides.

## Left to the builder
- Exact VAD library, thresholds, and pre-roll implementation.
- Token endpoint hosting and secret handling.
- PWA manifest, install prompts, styling.
- Real-device testing on iOS Safari and Android Chrome in poor-signal conditions.
