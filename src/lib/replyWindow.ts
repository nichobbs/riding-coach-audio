export type ReplyWindowInput = { coachSpeaking: boolean; eligible: boolean; windowMs: number; nowMs: number };

/** Opens for windowMs after the coach goes from speaking to silent; closes if she speaks again. */
export function createReplyWindow() {
  let wasSpeaking = false;
  let openUntil = 0;
  return {
    update({ coachSpeaking, eligible, windowMs, nowMs }: ReplyWindowInput): boolean {
      if (!eligible) {
        wasSpeaking = coachSpeaking;
        openUntil = 0;
        return false;
      }
      if (coachSpeaking) {
        wasSpeaking = true;
        openUntil = 0;
        return false;
      }
      if (wasSpeaking) {
        wasSpeaking = false;
        openUntil = nowMs + windowMs;
      }
      return nowMs < openUntil;
    },
  };
}
