import { useEffect, useRef, useState } from "react";
import { loadSpeechModel, transcribeBlob, voiceSupported } from "../../lib/render/voice";

type Step = "idle" | "confirm" | "loading" | "recording" | "working";
const KEY = "takt.voice.ok.v1";

// A small "Speak your description" control. Nothing is downloaded and the microphone stays off until the user agrees.
export default function VoiceInput({ onText }: { onText: (text: string) => void }) {
  const [step, setStep] = useState<Step>("idle");
  const [note, setNote] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  if (!voiceSupported()) return null;

  const begin = async () => {
    setNote("");
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* storage unavailable */
    }
    setStep("loading");
    try {
      await loadSpeechModel();
    } catch {
      setStep("idle");
      setNote(
        "Could not download the speech model. Check your connection and try again. You can still type your description.",
      );
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setStep("idle");
      setNote(
        "Takt needs your permission to use the microphone. Allow it in your browser's address bar, then try again. You can still type your description.",
      );
      return;
    }
    chunks.current = [];
    const r = new MediaRecorder(stream.current);
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = async () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      setStep("working");
      try {
        const text = await transcribeBlob(new Blob(chunks.current, { type: r.mimeType || "audio/webm" }));
        if (text) {
          onText(text);
          setNote("Added to your description. Read it and fix anything that sounds wrong.");
        } else setNote("I did not hear any words. Try again a little closer to the microphone.");
      } catch {
        setNote("Could not turn that recording into text. You can still type your description.");
      }
      setStep("idle");
    };
    rec.current = r;
    r.start();
    setStep("recording");
  };

  const start = () => {
    let ok = false;
    try {
      ok = localStorage.getItem(KEY) === "1";
    } catch {
      /* storage unavailable */
    }
    if (ok) void begin();
    else setStep("confirm");
  };

  return (
    <div className="mt-2" data-testid="voice">
      {step === "idle" && (
        <button
          type="button"
          onClick={start}
          className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-bold text-[#d0d0d0] hover:border-white hover:text-white"
        >
          Speak your description
        </button>
      )}
      {step === "confirm" && (
        <div className="rounded-lg bg-[#0f0f0f] p-3 text-xs text-[#d0d0d0]" role="group" aria-label="Voice setup">
          <p>
            Voice runs on your device. Your recording is not uploaded. The first time, Takt downloads the voice engine
            and a speech model of about 40 MB, then asks to use your microphone. It understands English only.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => void begin()}
              className="rounded-full bg-[#1db954] px-3 py-1.5 text-xs font-black text-black hover:bg-[#1ed760]"
            >
              Download and start
            </button>
            <button
              type="button"
              onClick={() => setStep("idle")}
              className="rounded-full px-3 py-1.5 text-xs font-bold text-[#b3b3b3] hover:text-white"
            >
              Not now
            </button>
          </div>
        </div>
      )}
      {step === "loading" && (
        <p className="text-xs text-[#b3b3b3]" role="status">
          Getting the speech model ready. This can take a minute the first time.
        </p>
      )}
      {step === "recording" && (
        <button
          type="button"
          onClick={() => rec.current?.stop()}
          className="rounded-full bg-[#e22134] px-3 py-1.5 text-xs font-black text-white"
          aria-label="Stop and add to my description"
        >
          Listening. Press to stop
        </button>
      )}
      {step === "working" && (
        <p className="text-xs text-[#b3b3b3]" role="status">
          Turning your voice into text.
        </p>
      )}
      {note && (
        <p className="mt-2 text-xs text-[#b3b3b3]" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
