# Riding Coach Audio

One-way live audio from a coach to riders' earphones. The coach's phone detects speech and sends only while she talks.

## Setup
1. Create a LiveKit project (LiveKit Cloud free tier is enough). Set `LIVEKIT_URL` in `wrangler.jsonc`.
2. Add secrets: `wrangler secret put LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` (Cloudflare dashboard: Worker > Settings > Variables and Secrets).
3. Sessions are stored in Workers KV (binding `SESSIONS`, no id so wrangler creates it on first deploy). If a deploy complains, create a namespace (`wrangler kv namespace create SESSIONS`) and add its `id` to `wrangler.jsonc`.
4. Local dev: copy `.dev.vars.example` to `.dev.vars`, then `npm run dev` (client) and `npm run worker` (API).
5. Deploy to Cloudflare Workers: `npm run deploy` (or connect the repo with build `npm run build`, deploy `npx wrangler deploy`). Coolify fallback: wrap `server/index.ts` with `@hono/node-server`, back `SESSIONS` with another store, and serve `dist/` statically.

## Using it
- Open the site, tap **Create session**. Share the 6-character code or the link (`/?code=ABC234`).
- Everyone opens the link or types the code on the landing page, then taps **Join as rider** or **Join as coach**.
- Anyone with the code can join as coach, so only share it with people you trust. Codes expire after 12 hours.

## Manual test checklist (real phones)
- [ ] iOS Safari and Android Chrome, installed as PWA
- [ ] Rider joins, screen stays on, audio plays after the Join tap
- [ ] One-bar mobile, then patchy wifi: audio intelligible
- [ ] First words of each instruction are not clipped
- [ ] Wind noise with headset mic: sensitivity slider and Mute control it
- [ ] Rider joins before coach: shows "Waiting for coach", then audio starts
- [ ] Coach drops and reconnects: rider resumes without reload
- [ ] Wrong code shows "Session not found. Check the code."
