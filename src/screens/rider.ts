import { AudioPresets, type RemoteParticipant, type Room } from "livekit-client";
import { startGatedMic, type GatedMic } from "../audio/gatedMic";
import { connectToRoom, fetchToken, RoomEvent, Track } from "../lib/livekit";
import type { JoinParams } from "../lib/joinParams";
import { joinTarget } from "../lib/landing";
import { canBecomeCoach } from "../lib/roleSwitch";
import { createReplyWindow } from "../lib/replyWindow";
import { decodeState, defaultTalkState, isAddressed, riderMicMode, riderTrackPermissions } from "../lib/talkState";
import { acquireWakeLock } from "../lib/wakeLock";

export function mountRider(root: HTMLElement, params: JoinParams) {
  root.innerHTML = `
    <main class="stack">
      <header class="stack-sm">
        <h1>Lesson audio</h1>
        <p class="muted" id="who-am-i"></p>
      </header>
      <div class="ring-wrap"><div class="ring waiting" id="ring"><span id="status" role="status">Tap Join to hear your coach</span></div></div>
      <p id="talking" style="text-align:center;font-weight:700;min-height:1.5em"></p>
      <div class="row" style="justify-content:center"><span class="chip" id="mic" role="status" hidden></span></div>
      <button class="btn" id="join">Join lesson</button>
      <button class="btn quiet" id="unlock" hidden>Tap to enable audio</button>
      <section class="card stack">
        <label class="field">Volume <input id="vol" type="range" min="0" max="1" step="0.05" value="1"></label>
        <button class="btn quiet" id="mute" hidden>Mute my mic</button>
      </section>
      <button class="btn quiet" id="become" disabled hidden>Become coach</button>
      <p id="quality" class="muted small"></p>
    </main>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  $("who-am-i").textContent = "Joining as " + params.name;
  const status = (s: string) => {
    $("status").textContent = s;
    $("ring").className = "ring " + (s.startsWith("Your turn") ? "replying" : s.startsWith("Listening") ? "listening" : "waiting");
  };
  const setMic = (text: string, air = false) => {
    const m = $("mic");
    m.textContent = text;
    m.hidden = !text;
    m.className = "chip" + (air ? " air" : "");
  };

  const audioEls: HTMLMediaElement[] = [];
  let wake: { release(): Promise<void> } | null = null;
  let muted = false;
  let gated: GatedMic | null = null;
  let plainMicOn = false;
  let busy = false;
  let permKey = "";
  const replyWindow = createReplyWindow();

  $("vol").addEventListener("input", (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    audioEls.forEach((a) => (a.volume = v));
  });
  $("mute").addEventListener("click", () => {
    muted = !muted;
    $("mute").textContent = muted ? "Unmute my mic" : "Mute my mic";
  });
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "visible" && wake) wake = await acquireWakeLock(navigator);
  });

  function run(room: Room) {
    const myId = room.localParticipant.identity;
    const coaches = (): RemoteParticipant[] =>
      [...room.remoteParticipants.values()].filter((p) => p.identity.startsWith("coach-")).sort((a, b) => (a.identity < b.identity ? -1 : 1));

    async function setPlainMic(on: boolean) {
      if (on === plainMicOn) return;
      plainMicOn = on;
      await room.localParticipant.setMicrophoneEnabled(
        on,
        on ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : undefined,
        on ? { dtx: true, red: true, audioPreset: AudioPresets.speech } : undefined,
      );
    }
    async function setGated(on: boolean) {
      if (on && !gated) {
        gated = await startGatedMic(room, { getThreshold: () => 0.5, isMuted: () => muted });
      } else if (!on && gated) {
        const g = gated;
        gated = null;
        await g.stop();
      }
    }

    $("become").addEventListener("click", async () => {
      await room.disconnect();
      location.href = joinTarget("coach", params.code, params.name) ?? "/";
    });

    async function evaluate() {
      if (busy) return;
      busy = true;
      try {
        $<HTMLButtonElement>("become").disabled = !canBecomeCoach([...room.remoteParticipants.values()].map((p) => p.identity));
        const list = coaches();
        const coach = list[0];
        const talk = coach ? decodeState(coach.attributes) : defaultTalkState();

        // Who may hear this rider: coaches only, or everyone in group mode.
        const perms = riderTrackPermissions(talk, list.map((c) => c.identity));
        const key = JSON.stringify(perms);
        if (key !== permKey) {
          permKey = key;
          room.localParticipant.setTrackSubscriptionPermissions(
            perms.all,
            perms.allowed.map((participantIdentity) => ({ participantIdentity, allowAll: true })),
          );
        }

        const addressed = isAddressed(talk, myId);
        const speaking = !!coach?.isSpeaking;
        $("talking").textContent = !coach
          ? ""
          : speaking
            ? talk.group || talk.to === "all"
              ? "Coach is talking to everyone"
              : addressed
                ? "Coach is talking to you"
                : "Coach is talking to others"
            : "";
        if (!coach) status("Waiting for coach");
        else if (audioEls.length || speaking) status("Listening");

        let mode = riderMicMode(talk, myId);
        if (muted) mode = "off";
        const open = replyWindow.update({
          coachSpeaking: speaking,
          eligible: mode === "reply-window" && addressed,
          windowMs: talk.windowSec * 1000,
          nowMs: Date.now(),
        });
        await setGated(mode === "open");
        await setPlainMic(mode === "reply-window" && open);
        if (plainMicOn) status("Your turn to reply");
        $("ring").classList.toggle("speaking", speaking && addressed && !plainMicOn);
        setMic(muted ? "Mic muted" : mode === "open" ? "Mic open" : plainMicOn ? "Mic live" : "", !muted && (mode === "open" || plainMicOn));
      } catch (err) {
        muted = true;
        $("mute").textContent = "Unmute my mic";
        setMic((err as Error).name === "NotAllowedError" ? "Microphone blocked: replies are off" : "Mic unavailable: replies are off");
      } finally {
        busy = false;
      }
    }

    const timer = setInterval(() => void evaluate(), 250);
    room.on(RoomEvent.Disconnected, () => {
      clearInterval(timer);
      void gated?.stop();
      status("Disconnected. Reload the page to rejoin");
    });
    $("mute").hidden = false;
    $("become").hidden = false;
  }

  $("join").addEventListener("click", async () => {
    // Unlock audio inside the tap, before any await.
    const unlockCtx = new AudioContext();
    void unlockCtx.resume();
    // Ask for mic permission now (then release the mic) so no prompt appears mid-lesson.
    try {
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      probe.getTracks().forEach((t) => t.stop());
    } catch {
      muted = true;
      $("mute").textContent = "Unmute my mic";
      setMic("Microphone blocked: replies are off");
    }
    try {
      status("Connecting");
      const { token, url } = await fetchToken(params, Math.random().toString(36).slice(2, 8));
      const room = await connectToRoom(token, url);
      $("join").hidden = true;
      wake = await acquireWakeLock(navigator);
      await room.startAudio().catch(() => {});
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        const el = track.attach() as HTMLMediaElement;
        el.volume = Number($<HTMLInputElement>("vol").value);
        document.body.appendChild(el);
        audioEls.push(el);
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => {
          el.remove();
          const i = audioEls.indexOf(el as HTMLMediaElement);
          if (i >= 0) audioEls.splice(i, 1);
        });
      });
      room.on(RoomEvent.Reconnecting, () => status("Reconnecting"));
      room.on(RoomEvent.Reconnected, () => status("Listening"));
      room.on(RoomEvent.ConnectionQualityChanged, (q, p) => {
        if (p.isLocal) $("quality").textContent = "Connection: " + q;
      });
      room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
        $("unlock").hidden = room.canPlaybackAudio;
      });
      $("unlock").addEventListener("click", () => void room.startAudio());
      status("Waiting for coach");
      run(room);
    } catch (err) {
      status((err as Error).message);
    }
  });
}
