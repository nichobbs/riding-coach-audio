export type CoachPipeline = {
  output: MediaStreamTrack;
  setOpen(open: boolean): void;
  analyser: AnalyserNode;
};

/**
 * mic -> delay (lookahead) -> gain gate -> destination track.
 * The VAD reads the undelayed mic, so the gate opens before the delayed speech arrives.
 */
export function createCoachPipeline(
  ctx: AudioContext,
  mic: MediaStream,
  opts: { lookaheadMs: number },
): CoachPipeline {
  const source = ctx.createMediaStreamSource(mic);
  const analyser = ctx.createAnalyser();
  const delay = ctx.createDelay(1);
  delay.delayTime.value = opts.lookaheadMs / 1000;
  const gate = ctx.createGain();
  gate.gain.value = 0;
  const dest = ctx.createMediaStreamDestination();

  source.connect(analyser);
  source.connect(delay);
  delay.connect(gate);
  gate.connect(dest);

  return {
    output: dest.stream.getAudioTracks()[0],
    analyser,
    setOpen(open) {
      gate.gain.setTargetAtTime(open ? 1 : 0, ctx.currentTime, 0.01);
    },
  };
}
