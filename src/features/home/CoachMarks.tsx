import { useEffect, useLayoutEffect, useMemo, useState } from "react";

export interface CoachStep {
  id: string;
  target: string; // CSS selector of the control this step points at
  title: string;
  body: string;
  done: boolean; // already completed by the user: skipped
}

// First-run guide: anchored to the real controls with an arrow, "Step n of m" in text.
export default function CoachMarks({ steps, onDone }: { steps: CoachStep[]; onDone: () => void }) {
  const active = useMemo(() => {
    const open = steps.filter((s) => !s.done);
    return open.length ? open : steps.slice(-1);
  }, [steps]);
  const [i, setI] = useState(0);
  const step = active[Math.min(i, active.length - 1)];
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const el = document.querySelector(step.target) as HTMLElement | null;
    el?.scrollIntoView({ block: "center", behavior: "auto" });
    // Bring the whole section (heading included) below the sticky top bar.
    const sec = (el?.closest("section") ?? el) as HTMLElement | null;
    const main = el?.closest("main") as HTMLElement | null;
    if (sec && main) {
      const gap = sec.getBoundingClientRect().top - 140;
      if (gap < 0) main.scrollTop += gap;
    }
  }, [step.target]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = document.querySelector(step.target) as HTMLElement | null;
      if (el) {
        const r = el.getBoundingClientRect();
        setBox((b) =>
          b &&
          Math.abs(b.x - r.left) < 0.5 &&
          Math.abs(b.y - r.top) < 0.5 &&
          Math.abs(b.w - r.width) < 0.5 &&
          Math.abs(b.h - r.height) < 0.5
            ? b
            : { x: r.left, y: r.top, w: r.width, h: r.height },
        );
      } else setBox(null);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step.target]);

  const W = Math.min(300, window.innerWidth - 24);
  const NAV_SAFE = 132; // keep the ring and the card clear of the top bars (mobile nav ~64px + toolbar 56px + margin)
  const below = !box || box.y + box.h + 190 < window.innerHeight;
  const left = box
    ? Math.min(Math.max(12, box.x + box.w / 2 - W / 2), window.innerWidth - W - 12)
    : window.innerWidth / 2 - W / 2;
  const top = box ? (below ? Math.max(box.y + box.h + 14, NAV_SAFE) : Math.max(NAV_SAFE, box.y - 14 - 150)) : 100;
  const arrowX = box ? Math.min(Math.max(20, box.x + box.w / 2 - left), W - 20) : W / 2;
  const last = i >= active.length - 1;
  const RING_TOP = NAV_SAFE + 8; // ring stroke + offset add ~4px above its box: stay clear of the heading above
  const ring = box
    ? {
        x: box.x - 4,
        y: Math.max(box.y - 4, RING_TOP),
        w: box.w + 8,
        h: box.y + box.h + 4 - Math.max(box.y - 4, RING_TOP),
      }
    : null;
  const single = active.length === 1;

  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      {ring && ring.h > 12 && (
        <div
          className="absolute rounded-xl ring-2 ring-[#1ed760] ring-offset-2 ring-offset-transparent"
          style={{ left: ring.x, top: ring.y, width: ring.w, height: ring.h }}
        />
      )}
      <div
        className="pointer-events-auto absolute rounded-xl bg-[#ececec] p-4 text-black shadow-2xl"
        style={{ left, top, width: W }}
        role="dialog"
        aria-label="Quick tour"
      >
        {box && (
          <span
            className="absolute h-3 w-3 rotate-45 bg-[#ececec]"
            style={{ left: arrowX - 6, [below ? "top" : "bottom"]: -6 } as React.CSSProperties}
          />
        )}
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#555]">
          {single ? "Tip" : `Step ${Math.min(i, active.length - 1) + 1} of ${active.length}`}
        </p>
        <p className="mt-1 text-sm font-black">{step.title}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#333]">{step.body}</p>
        <div className="mt-3 flex items-center justify-between">
          <button onClick={onDone} className="text-xs font-bold text-[#555] hover:text-black">
            Skip tour
          </button>
          <button
            onClick={() => (last ? onDone() : setI(i + 1))}
            className="rounded-full bg-black px-4 py-1.5 text-xs font-black text-white"
          >
            {last ? "Got it" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
