# Riding Coach Audio

One-way live audio from a coach to riders' earphones. The coach's phone detects speech and sends only while she talks.

## Setup
1. Create a LiveKit project (LiveKit Cloud free tier is enough) and note the URL, API key and secret.
2. Set `LIVEKIT_URL` in `wrangler.jsonc`. Add secrets: `wrangler secret put LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LESSON_PASSCODE`.
3. Local dev: copy `.dev.vars.example` to `.dev.vars`, then `npm run dev` (client) and `npm run worker` (API).
4. Deploy to Cloudflare Workers: `npm run deploy`. Coolify fallback: wrap `server/index.ts` with `@hono/node-server` and serve `dist/` statically.

## Links
- Coach: `https://<host>/coach?room=<room>&key=<passcode>`
- Rider: `https://<host>/rider?room=<room>&key=<passcode>`

## Manual test checklist (real phones)
- [ ] iOS Safari and Android Chrome, installed as PWA
- [ ] Rider joins, screen stays on, audio plays after the Join tap
- [ ] One-bar mobile, then patchy wifi: audio intelligible
- [ ] First words of each instruction are not clipped
- [ ] Wind noise with headset mic: sensitivity slider and Mute control it
- [ ] Rider joins before coach: shows "Waiting for coach", then audio starts
- [ ] Coach drops and reconnects: rider resumes without reload
- [ ] Wrong key shows "Wrong or missing lesson key"
