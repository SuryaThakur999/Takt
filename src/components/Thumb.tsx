import { useEffect, useRef, useState } from "react";
import type { EditPlan } from "../lib/types";
import { artPosterTime, drawFrame, ensureFonts, type RenderState } from "../lib/render/compositor";

interface Props {
  plan: EditPlan;
  width?: number;
  height?: number;
  className?: string;
  art?: boolean; // cover art: a code-drawn colour scene behind the frame (for text-only styles)
  live?: boolean; // plays the film while the pointer is over it
  at?: number; // poster time in seconds (default: the end card)
}

const hash = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};
const PALETTE = ["#7c9cff", "#1ed760", "#ff7a59", "#c77dff", "#ffd166", "#4cc9f0"];

// Real cover art for templates and projects: an actual compositor frame from the plan,
// rendered with the same engine that cuts the film. Text-only styles get a colour scene behind the type.
export default function Thumb({ plan, width = 320, height = 320, className, art, live, at }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hot, setHot] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false,
      raf = 0;
    (async () => {
      await ensureFonts();
      if (dead) return;
      const canvas = ref.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const cover = {
        ...plan,
        madeWith: false,
        scenes: plan.scenes.map((sc) =>
          sc.flags?.cardTheme ? { ...sc, flags: { ...sc.flags, cardTheme: undefined } } : sc,
        ),
      };
      const state: RenderState = { plan: cover, assets: new Map(), media: new Map(), mode: "preview" };
      const last = plan.scenes[plan.scenes.length - 1];
      const posterT =
        at != null
          ? Math.min(Math.max(at, 0.02), Math.max(plan.totalDuration - 0.02, 0.02))
          : (artPosterTime(plan) ??
            (last?.kind === "endCard"
              ? Math.max(plan.totalDuration - last.duration / 2, 0.05)
              : Math.min(Math.max((plan.scenes[0]?.duration ?? 0.6) * 0.8, 0.05), plan.totalDuration - 0.05)));
      const seed = hash(plan.id + plan.brief);
      const accent = PALETTE[seed % PALETTE.length];
      const paint = (t: number) => {
        const size = { w: canvas.width, h: canvas.height };
        if (art) {
          ctx.globalCompositeOperation = "source-over";
          const g = ctx.createLinearGradient(0, 0, size.w, size.h);
          g.addColorStop(0, "#161616");
          g.addColorStop(1, accent + "55");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, size.w, size.h); // flat tint in the brand colour; the project's own words sit on top
          const off = document.createElement("canvas");
          off.width = canvas.width;
          off.height = canvas.height;
          const octx = off.getContext("2d");
          if (octx) {
            drawFrame(octx, state, t, size);
            ctx.globalCompositeOperation = "lighten";
            ctx.drawImage(off, 0, 0);
            ctx.globalCompositeOperation = "source-over";
          }
        } else drawFrame(ctx, state, t, size);
      };
      if (live && hot) {
        const t0 = performance.now();
        const tick = () => {
          if (dead) return;
          paint(((performance.now() - t0) / 1000) % Math.max(plan.totalDuration - 0.05, 0.1));
          raf = requestAnimationFrame(tick);
        };
        tick();
      } else paint(posterT);
      setReady(true);
    })();
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
    };
  }, [plan, art, live, hot, at]);

  void ready;
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={className}
      onMouseEnter={live ? () => setHot(true) : undefined}
      onMouseLeave={live ? () => setHot(false) : undefined}
    />
  );
}
