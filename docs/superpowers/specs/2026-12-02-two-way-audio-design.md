# Two-way Audio, Names and Targeting: Design (extends the 2026-11-29 and 2026-12-01 designs)

## Intent
Coach can talk to everyone or chosen riders, hears riders reply, and can enable group mode. Riders are mostly on Bluetooth earphones, so their mic must stay off (fully released) except in short reply windows, to avoid the Bluetooth switch to low-quality call audio.

## Goals
- Everyone enters a name when joining; names show on the coach's rider list.
- Coach picks recipients: Everyone or specific riders. Selection is sticky. Unaddressed riders hear nothing from her.
- Reply window: after the coach stops speaking to a rider, that rider's mic opens for N seconds (default 5, coach-adjustable) and the coach hears them. Mic fully released when the window closes.
- Coach controls per rider: Allow replies (default on) and Open mic (continuous voice-activated talk-back, default off).
- Group mode (coach switch): every participant's mic is voice-activated and everyone hears everyone.
- Riders see whether the coach is talking to them, to everyone, or to others, and whether their mic is open.

## Non-goals
- Server-enforced audio routing (trust model: anyone with the code is trusted), recording, text chat, more than a handful of riders.

## Design (calls marked)
- Join requires a name (1-30 chars). Passed to `/api/token`, set as the LiveKit participant name (call: names need not be unique; identity stays unique).
- Grants: coach and rider may publish MICROPHONE only (no camera or screen). Coach may update own attributes.
- Shared state lives in the coach's participant attributes, all strings: `to` ("all" or comma-separated rider identities), `group` ("1"/"0"), `win` (seconds), `noreply` and `open` (comma-separated rider identities). Call: with several coaches, riders follow the first coach by identity order.
- Routing uses publisher-side `setTrackSubscriptionPermissions`: coach's track goes to everyone when `to=all` or group, else only the listed riders. Rider tracks go to coaches only, or to everyone in group mode. Coach re-applies on selection change and on joins; riders re-apply when a coach joins or group changes.
- Rider mic modes (pure function of state): `open` (group or listed in `open`: gated mic with voice detection, same pipeline as the coach), `reply-window` (default, unless listed in `noreply`), `off`. Reply window plain mic via `setMicrophoneEnabled`, released on close. Window opens when the coach, addressing this rider, goes from speaking to silent; closes on expiry or when the coach speaks again.
- First on-device test must measure the Bluetooth route-switch delay; if the start of replies is clipped, open the window as soon as the coach starts speaking to the rider (fallback, not built now).
