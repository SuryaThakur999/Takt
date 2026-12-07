// On-device speech to text. Whisper (tiny, English) runs in this browser through Transformers.js (Apache-2.0).
// The voice engine (pinned version) and the speech model (about 40 MB) are downloaded once on first use,
// after the user agrees. The audio itself is never uploaded.
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
export const VOICE_MODEL = "Xenova/whisper-tiny.en";
let asr: Promise<(pcm: Float32Array) => Promise<{ text: string }>> | null = null;

export function loadSpeechModel() {
  if (!asr) {
    asr = (async () => {
      const m: any = await import(/* @vite-ignore */ LIB);
      return await m.pipeline("automatic-speech-recognition", VOICE_MODEL, { device: "wasm", dtype: "q8" });
    })();
    asr.catch(() => {
      asr = null;
    });
  }
  return asr;
}

// Whisper prints tags such as [BLANK_AUDIO] or (music) for silence and noise. Those are not words.
export const cleanTranscript = (t: string) =>
  t
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export async function transcribeBlob(blob: Blob): Promise<string> {
  const model = await loadSpeechModel();
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    const out = await model(audio.getChannelData(0));
    return cleanTranscript(out.text ?? "");
  } finally {
    ctx.close().catch(() => {});
  }
}

export const voiceSupported = () =>
  typeof navigator !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== "undefined" &&
  typeof AudioContext !== "undefined" &&
  typeof WebAssembly !== "undefined";
