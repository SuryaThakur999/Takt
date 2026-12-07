import { useEffect, useRef, useState } from "react";
import type { EditPlan, MediaAsset } from "../../lib/types";
import { previewSize } from "../../lib/render/media";
import { artPosterTime, drawFrame, ensureFonts, type RenderState } from "../../lib/render/compositor";

export interface SeekRequest {
  t: number;
  n: number; // monotonic id so repeated seeks to the same t still fire
}

interface Props {
  plan: EditPlan;
  assets: MediaAsset[];
  playing: boolean;
  loop: boolean;
  exporting: boolean;
  seekReq: SeekRequest | null;
  onPlayhead: (t: number) => void;
  onEnded: () => void;
  onWatch?: () => void;
  mediaRef: { current: Map<string, HTMLImageElement | HTMLVideoElement> };
}

// Canvas preview: requestAnimationFrame drives the same compositor used for export.
export default function Preview({
  plan,
  assets,
  playing,
  loop,
  exporting,
  seekReq,
  onPlayhead,
  onEnded,
  onWatch,
  mediaRef,
}: Props) {
  const [atStart, setAtStart] = useState(true);
  const dims = previewSize(plan.aspect ?? "16:9");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tRef = useRef(0);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const loopRef = useRef(loop);
  loopRef.current = loop;
  const exportingRef = useRef(exporting);
  exportingRef.current = exporting;

  // Prepare decode elements for plan assets
  useEffect(() => {
    for (const a of assets) {
      if (mediaRef.current.has(a.id)) continue;
      if (a.kind === "image") {
        const img = new Image();
        img.src = a.url;
        mediaRef.current.set(a.id, img);
      } else if (a.kind === "video") {
        const v = document.createElement("video");
        v.src = a.url;
        v.muted = true;
        v.preload = "auto";
        v.playsInline = true;
        mediaRef.current.set(a.id, v);
      }
    }
  }, [assets, mediaRef]);

  useEffect(() => {
    tRef.current = 0;
  }, [plan.id]);

  // External scrub: jump the playhead (and, via the preview seek path, the media).
  useEffect(() => {
    if (seekReq && Number.isFinite(seekReq.t)) tRef.current = seekReq.t;
  }, [seekReq]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let fontsLoaded = false;
    const loopFn = (now: number) => {
      if (!Number.isFinite(tRef.current)) tRef.current = 0;
      const dt = (now - last) / 1000;
      last = now;
      if (playingRef.current) {
        tRef.current += dt;
        if (tRef.current >= plan.totalDuration) {
          if (loopRef.current) {
            tRef.current = 0;
          } else {
            tRef.current = plan.totalDuration;
            onEnded();
          }
        }
        onPlayhead(tRef.current);
      }
      // During export the exporter owns the shared video elements' currentTime;
      // drawing here would fight its awaited seeks. Hold the last preview frame.
      if (!exportingRef.current && fontsLoaded) {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (canvas && ctx) {
          const state: RenderState = {
            plan,
            assets: new Map(assets.map((a) => [a.id, a])),
            media: mediaRef.current,
            mode: "preview",
          };
          // Poster: before the first play, show a real frame of the first scene (never black).
          const first = plan.scenes[0];
          const poster =
            artPosterTime(plan) ??
            Math.min(Math.max((first?.duration ?? 1) * 0.6, 0.45), Math.max(plan.totalDuration - 0.05, 0.05));
          const showPoster = !playingRef.current && tRef.current < 0.05;
          drawFrame(ctx, state, showPoster ? poster : Math.min(tRef.current, plan.totalDuration - 0.001), {
            w: canvas.width,
            h: canvas.height,
          });
          const start = tRef.current < 0.05 && !playingRef.current;
          setAtStart((prev) => (prev === start ? prev : start));
        }
      }
      raf = requestAnimationFrame(loopFn);
    };
    ensureFonts().then(() => {
      fontsLoaded = true;
    });
    raf = requestAnimationFrame(loopFn);
    return () => cancelAnimationFrame(raf);
  }, [plan, assets, mediaRef, onPlayhead, onEnded]);

  const vertical = (plan.aspect ?? "16:9") === "9:16";
  return (
    <div
      className={`relative mx-auto w-full ${vertical ? "max-w-[300px] sm:max-w-[340px]" : plan.aspect === "1:1" ? "max-w-[520px]" : ""}`}
    >
      <canvas
        ref={canvasRef}
        width={dims.w}
        height={dims.h}
        style={{ aspectRatio: `${dims.w} / ${dims.h}` }}
        className="w-full rounded-lg bg-[#0b0b0b] shadow-2xl ring-1 ring-white/10"
      />
      {atStart && !playing && !exporting && onWatch && (
        <button
          onClick={onWatch}
          className="absolute bottom-[6%] left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-[#1db954] px-4 py-2 text-xs font-black text-black shadow-2xl transition hover:scale-105 hover:bg-[#1ed760] sm:px-6 sm:py-3 sm:text-sm"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
          Watch your film
        </button>
      )}
    </div>
  );
}
