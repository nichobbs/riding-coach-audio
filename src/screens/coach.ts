import { createCoachPipeline } from "../audio/coachPipeline";
import { createVoiceGate } from "../audio/voiceGate";
import { startVad } from "../audio/vad";
import { connectAndPublish, fetchToken, RoomEvent } from "../lib/livekit";
import type { JoinParams } from "../lib/joinParams";

export function mountCoach(root: HTMLElement, params: JoinParams) {
  root.innerHTML = `
    <h1>Coach</h1>
    <p id="status">Ready</p>
    <button id="toggle">Start lesson</button>
    <div><meter id="level" min="0" max="1" value="0"></meter> <span id="tx">Silent</span></div>
    <p>Listeners: <span id="count">0</span></p>
    <label>Sensitivity <input id="sens" type="range" min="0.1" max="0.9" step="0.05" value="0.5"></label>
    <button id="mute">Mute</button>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  const status = (s: string) => ($("status").textContent = s);

  let stop: (() => Promise<void>) | null = null;
  let muted = false;
  let threshold = 0.5;

  $("sens").addEventListener("input", (e) => (threshold = 1 - Number((e.target as HTMLInputElement).value)));
  $("mute").addEventListener("click", () => {
    muted = !muted;
    $("mute").textContent = muted ? "Unmute" : "Mute";
  });

  $("toggle").addEventListener("click", async () => {
    if (stop) {
      await stop();
      stop = null;
      $("toggle").textContent = "Start lesson";
      status("Lesson ended");
      return;
    }
    try {
      status("Starting...");
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const ctx = new AudioContext();
      await ctx.resume();
      const pipe = createCoachPipeline(ctx, mic, { lookaheadMs: 200 });
      const { token, url } = await fetchToken(params, Math.random().toString(36).slice(2, 8));
      const room = await connectAndPublish(pipe.output, token, url);
      const gate = createVoiceGate({ hangoverMs: 600, threshold });
      const vad = await startVad(mic, (p) => {
        gate.setThreshold(threshold);
        const open = !muted && gate.update(p, performance.now());
        pipe.setOpen(open);
        $("tx").textContent = open ? "Transmitting" : "Silent";
      });
      const buf = new Uint8Array(pipe.analyser.fftSize);
      let raf = 0;
      const meter = () => {
        pipe.analyser.getByteTimeDomainData(buf);
        let max = 0;
        for (const v of buf) max = Math.max(max, Math.abs(v - 128) / 128);
        ($("level") as HTMLMeterElement).value = max;
        raf = requestAnimationFrame(meter);
      };
      meter();
      const count = () => ($("count").textContent = String(room.remoteParticipants.size));
      room.on(RoomEvent.ParticipantConnected, count).on(RoomEvent.ParticipantDisconnected, count);
      room.on(RoomEvent.Reconnecting, () => status("Reconnecting..."));
      room.on(RoomEvent.Reconnected, () => status("Live"));
      count();
      stop = async () => {
        cancelAnimationFrame(raf);
        vad.stop();
        await room.disconnect();
        mic.getTracks().forEach((t) => t.stop());
        await ctx.close();
      };
      $("toggle").textContent = "Stop lesson";
      status("Live");
    } catch (err) {
      const name = (err as Error).name;
      status(name === "NotAllowedError" ? "Microphone blocked: allow mic access and retry" : (err as Error).message);
    }
  });
}
