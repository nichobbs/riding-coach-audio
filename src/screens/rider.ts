import { connectAsListener, fetchToken, RoomEvent, Track } from "../lib/livekit";
import { acquireWakeLock } from "../lib/wakeLock";
import { isCoachIdentity } from "../lib/roles";
import type { JoinParams } from "../lib/joinParams";

export function mountRider(root: HTMLElement, params: JoinParams) {
  root.innerHTML = `
    <h1>Lesson audio</h1>
    <p id="status">Tap Join to hear your coach</p>
    <button id="join">Join</button>
    <button id="unlock" hidden>Tap to enable audio</button>
    <label>Volume <input id="vol" type="range" min="0" max="1" step="0.05" value="1"></label>
    <p id="quality"></p>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  const status = (s: string) => ($("status").textContent = s);
  const audioEls: HTMLMediaElement[] = [];
  let wake: { release(): Promise<void> } | null = null;

  $("vol").addEventListener("input", (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    audioEls.forEach((a) => (a.volume = v));
  });
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "visible" && wake) wake = await acquireWakeLock(navigator);
  });

  $("join").addEventListener("click", async () => {
    // Unlock audio inside the tap, before any await.
    const unlockCtx = new AudioContext();
    void unlockCtx.resume();
    try {
      status("Connecting...");
      const { token, url } = await fetchToken(params, Math.random().toString(36).slice(2, 8));
      const room = await connectAsListener(token, url);
      $("join").hidden = true;
      wake = await acquireWakeLock(navigator);
      await room.startAudio().catch(() => {});
      const waiting = () => status("Waiting for coach");
      const hasCoachAudio = () => audioEls.length > 0;
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        const el = track.attach() as HTMLMediaElement;
        el.volume = Number(($("vol") as HTMLInputElement).value);
        document.body.appendChild(el);
        audioEls.push(el);
        status("Listening");
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => {
          el.remove();
          const i = audioEls.indexOf(el as HTMLMediaElement);
          if (i >= 0) audioEls.splice(i, 1);
        });
        waiting();
      });
      room.on(RoomEvent.Reconnecting, () => status("Reconnecting..."));
      room.on(RoomEvent.Reconnected, () => status(hasCoachAudio() ? "Listening" : "Waiting for coach"));
      room.on(RoomEvent.Disconnected, () => status("Disconnected. Reload to rejoin."));
      room.on(RoomEvent.ParticipantDisconnected, (p) => {
        if (isCoachIdentity(p.identity)) status("Coach reconnecting...");
      });
      room.on(RoomEvent.ConnectionQualityChanged, (q, p) => {
        if (p.isLocal) $("quality").textContent = "Connection: " + q;
      });
      room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
        $("unlock").hidden = room.canPlaybackAudio;
      });
      $("unlock").addEventListener("click", () => void room.startAudio());
      waiting();
    } catch (err) {
      status((err as Error).message);
    }
  });
}
