import { useEffect, useRef, useState } from "react";

// Spotify-style waveform strip for the music bed. Decodes locally with Web Audio,
// no dependency. Green bars on transparent, like the app's accent.
export default function PeakBar({ url }: { url: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await (await fetch(url)).arrayBuffer();
        const ac = new OfflineAudioContext(1, 1, 44100);
        const buf = await ac.decodeAudioData(raw);
        if (cancelled) return;
        const data = buf.getChannelData(0);
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        const bars = 160;
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#1db954";
        const step = Math.floor(data.length / bars);
        for (let i = 0; i < bars; i++) {
          let peak = 0;
          const off = i * step;
          for (let j = 0; j < step; j += 64) {
            const v = Math.abs(data[off + j] ?? 0);
            if (v > peak) peak = v;
          }
          const bh = Math.max(2, peak * h * 0.95);
          const bw = w / bars;
          ctx.fillRect(i * bw + bw * 0.18, (h - bh) / 2, bw * 0.64, bh);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (failed) return null;
  return <canvas ref={canvasRef} width={640} height={48} className="h-12 w-full rounded bg-[#0f0f0f]" />;
}
