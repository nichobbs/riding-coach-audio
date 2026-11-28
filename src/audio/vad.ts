import { MicVAD } from "@ricky0123/vad-web";

/** Streams a per-frame speech probability from the given mic stream. */
export async function startVad(stream: MediaStream, onProbability: (p: number) => void): Promise<{ stop(): void }> {
  const vad = await MicVAD.new({
    getStream: async () => stream,
    baseAssetPath: "/vad/",
    onnxWASMBasePath: "/vad/",
    model: "legacy",
    onFrameProcessed: (probs) => onProbability(probs.isSpeech),
  });
  await vad.start();
  return { stop: () => void vad.destroy() };
}
