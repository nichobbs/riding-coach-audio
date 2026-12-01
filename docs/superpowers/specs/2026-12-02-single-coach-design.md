# Single Coach and Role Switching: Design (extends the two-way design)

## Intent
Only one person can hold the coach role in a session at a time. The coach can hand over by switching to rider, which frees the role for someone else to take.

## Goals
- Server refuses a coach token (409) while a different coach is connected to the room.
- A coach who refreshes or reconnects keeps her seat: her identity is stored per session code on her phone and reused, and a request whose identity matches the connected coach is allowed.
- Coach screen has "Switch to rider": ends her lesson and rejoins as a rider with the same name.
- Rider screen has "Become coach", enabled only while no coach is connected; clicking it joins as coach. If someone else wins the race, the user sees "Someone is already coaching".
- A coach who disappears (closes the app, loses signal) frees the role once LiveKit drops her participant (normally within about 15 seconds).

## Non-goals
- Locking against two clicks within the same instant (server check is best effort), approving or transferring the role to a named person.

## Design (calls marked)
- Source of truth is LiveKit's live participant list, read by the Worker with `RoomServiceClient.listParticipants` over HTTPS (call: no extra storage, immediate consistency). If that lookup fails the server allows the request (call: fail open, so a LiveKit REST hiccup never blocks a lesson).
- `createApp(deps)` takes `deps.listCoachIdentities(room, env)` so tests inject a fake.
- Coach identity is `coach-<id>`; the client reuses `<id>` kept in localStorage under `coachId:<CODE>` (call).
- Existing "several coaches" handling in the rider screen stays (harmless).
