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
- Only one person can be coach at a time. The coach can tap **Switch to rider** to hand over, and riders see **Become coach** enabled once no coach is connected. A coach who refreshes or drops out and returns keeps her seat; if she vanishes entirely the role frees up after LiveKit drops her (about 15 seconds).
- Anyone with the code can join as rider or take a free coach seat, so only share it with people you trust. Codes expire after 12 hours.

## Talking during a lesson
- Everyone enters a name on the landing page. The coach sees riders by name.
- **Talk to:** the coach picks Everyone or specific riders. Riders not selected hear nothing from her.
- **Reply window:** after the coach stops speaking to a rider, that rider's mic opens for a few seconds (coach sets the length, default 5) so they can answer. The mic is fully released afterwards, so Bluetooth earphones stay in high-quality playback.
- **Allow replies / Open mic (per rider):** replies can be switched off for a rider, or the rider can be given a continuously open, voice-activated mic.
- **Group mode:** everyone's mic is voice-activated and everyone hears everyone.
- Routing is enforced by each phone (publisher-side permissions), which is fine for a trusted group but not a security boundary.

## Manual test checklist (real phones)
- [ ] iOS Safari and Android Chrome, installed as PWA
- [ ] Rider joins, screen stays on, audio plays after the Join tap
- [ ] One-bar mobile, then patchy wifi: audio intelligible
- [ ] First words of each instruction are not clipped
- [ ] Wind noise with headset mic: sensitivity slider and Mute control it
- [ ] Rider joins before coach: shows "Waiting for coach", then audio starts
- [ ] Coach drops and reconnects: rider resumes without reload
- [ ] Wrong code shows "Session not found. Check the code."
- [ ] Bluetooth earbuds: measure the delay at the start of a reply window (is the first word clipped?)
- [ ] Rider not selected by the coach hears nothing from her and never gets a reply window
- [ ] Coach speaking again cancels an open reply window
- [ ] Rider mic indicator on the phone goes away after the window closes (iOS and Android)
- [ ] Group mode with three phones: everyone hears everyone, no feedback with earphones
- [ ] Rider joining while specific riders are selected hears nothing until selected
- [ ] Second phone tries "Join as coach" while a coach is live: refused with "Someone is already coaching"
- [ ] Coach taps Switch to rider: a rider's Become coach button enables and works
- [ ] Coach refreshes the page mid-lesson and gets her seat back
