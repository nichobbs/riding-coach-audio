# Sessions and Landing Page: Design (extends 2026-11-29 design)

## Intent
Replace the shared lesson passcode with self-service sessions. Anyone creates a session on the landing page and gets a 6-character code plus a shareable link. Anyone with the code joins and picks a role (coach or rider) at join time. The code is the only secret; the user judged 6 characters sufficient.

## Goals
- Landing page `/`: "Create session" (shows code, copy link) and "Join" (code box + Coach / Rider buttons).
- Share link `/?code=ABC123` prefills the code; the person still picks their role.
- Riders may join before the coach goes live and see "Waiting for coach".
- Unknown or expired code gives a clear "session not found".

## Non-goals
- Accounts, session lists, ending sessions early, more than one active coach being prevented.

## Design (calls marked)
- Code: 6 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` minus ambiguous glyphs, 32-symbol alphabet (call: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), generated with `crypto.getRandomValues` (32 divides 256, so unbiased). Input is uppercased and trimmed.
- Store: Cloudflare KV binding `SESSIONS`, key `s:<code>`, TTL 12 h (call). Create retries on collision.
- `POST /api/session` returns `{ code }`. Rate limited per IP.
- `POST /api/token` body `{ role, code, identity }`. Unknown code: 404. Role "coach" gets publish rights; identity is `coach-<identity>`, riders `rider-<identity>` (call: several coaches allowed, identities cannot collide across roles).
- Rate limit: Workers Rate Limiting binding `LIMITER`, applied to session creation and token requests (call: 20 per 60 s per IP).
- Routes: `/` landing, `/coach?code=`, `/rider?code=`. `LESSON_PASSCODE` and the `key` param are removed.
- Deploy: `kv_namespaces` binding without an id so wrangler auto-provisions it on deploy (call; fallback is creating the namespace and pasting its id).
