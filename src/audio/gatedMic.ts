import { AudioPresets, Track, type Room } from "livekit-client";
import { createCoachPipeline } from "./coachPipeline";
import { createVoiceGate } from "./voiceGate";
import { startVad } from "./vad";

export type GatedMic = { analyser: AnalyserNode; stop(): Promise<void> };

/** Voice-activated mic published to the room. stop() releases the mic completely. */
export async function startGatedMic(
  room: Room,
  opts: { getThreshold(): number; isMuted(): boolean; onOpen?(open: boolean): void },
): Promise<GatedMic> {
  const mic = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const ctx = new AudioContext();
  await ctx.resume();
  const pipe = createCoachPipeline(ctx, mic, { lookaheadMs: 200 });
  await room.localParticipant.publishTrack(pipe.output, {
    source: Track.Source.Microphone,
    dtx: true,
    red: true,
    audioPreset: AudioPresets.speech,
  });
  const gate = createVoiceGate({ hangoverMs: 600, threshold: opts.getThreshold() });
  const vad = await startVad(mic, (p) => {
    gate.setThreshold(opts.getThreshold());
    const open = !opts.isMuted() && gate.update(p, performance.now());
    pipe.setOpen(open);
    opts.onOpen?.(open);
  });
  return {
    analyser: pipe.analyser,
    async stop() {
      vad.stop();
      await room.localParticipant.unpublishTrack(pipe.output);
      mic.getTracks().forEach((t) => t.stop());
      await ctx.close();
    },
  };
}
