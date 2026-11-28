export type VoiceGate = {
  update(speechProbability: number, nowMs: number): boolean;
  setThreshold(t: number): void;
};

export function createVoiceGate(opts: { hangoverMs: number; threshold: number }): VoiceGate {
  let threshold = opts.threshold;
  let lastSpeechMs = -Infinity;
  return {
    update(p, nowMs) {
      if (p >= threshold) lastSpeechMs = nowMs;
      return nowMs - lastSpeechMs <= opts.hangoverMs;
    },
    setThreshold(t) {
      threshold = t;
    },
  };
}
