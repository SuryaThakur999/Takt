import { useRef, useState } from "react";
import type { Aspect, EditPlan } from "../../lib/types";
import { filmLabel } from "../../lib/types";
import { ASPECTS, RES_LABEL } from "../../lib/render/media";

interface Props {
  plan: EditPlan;
  title: string;
  playing: boolean;
  playhead: number; // seconds
  onTogglePlay: () => void;
  onSeek: (t: number) => void;
  onExport: () => void;
  onExportAll: () => void;
  proLock?: boolean; // Free plan: 1080p needs Pro
  exporting: boolean;
  exportProgress: number;
  exportRes: "720" | "1080" | "2160";
  setExportRes: (r: "720" | "1080" | "2160") => void;
  show4k?: boolean;
  exportFps: 24 | 30;
  setExportFps: (f: 24 | 30) => void;
  aspect: Aspect;
  setAspect: (a: Aspect) => void;
  exportError: string | null;
  exportNotice: string | null;
}

function fmt(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const SHAPE: Record<Aspect, string> = { "16:9": "h-2.5 w-4", "9:16": "h-4 w-2.5", "1:1": "h-3 w-3" };

// Player bar: shown only once a plan exists. Play/scrub on the left and center, format + export on the right.
export default function BottomBar(p: Props) {
  const { plan } = p;
  const total = plan.totalDuration;
  const pct = total > 0 ? Math.min(100, (p.playhead / total) * 100) : 0;
  const [more, setMore] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const scrubTo = (clientX: number) => {
    const bar = barRef.current;
    if (!bar || total <= 0) return;
    const rect = bar.getBoundingClientRect();
    if (!(rect.width > 0)) return;
    const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    p.onSeek(frac * total);
  };

  return (
    <footer className="relative flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/5 bg-black px-4 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:flex-nowrap">
      <div className="hidden w-56 min-w-0 items-center gap-3 lg:flex">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white" title={p.title}>
            {p.title}
          </p>
          <p className="truncate text-xs text-[#b3b3b3]">
            {filmLabel(plan)} · {plan.aspect ?? "16:9"}
          </p>
        </div>
      </div>

      <div className="order-1 flex min-w-0 flex-1 basis-full items-center gap-3 lg:order-none lg:basis-0">
        <button
          data-coach="play"
          onClick={p.onTogglePlay}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black transition hover:scale-105"
          title={p.playing ? "Pause" : "Play the preview"}
          aria-label={p.playing ? "Pause" : "Play the preview"}
        >
          {p.playing ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
              <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
        <span className="w-9 text-right text-[11px] text-[#b3b3b3]">{fmt(p.playhead)}</span>
        <div
          ref={barRef}
          className="group relative h-1.5 min-w-[96px] flex-1 cursor-pointer rounded-full bg-[#4d4d4d]"
          onPointerDown={(e) => {
            dragging.current = true;
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
            scrubTo(e.clientX);
          }}
          onPointerMove={(e) => dragging.current && scrubTo(e.clientX)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          <div
            className="h-full rounded-full bg-white transition group-hover:bg-[#1db954]"
            style={{ width: `${pct}%` }}
          />
          <div
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 shadow transition group-hover:opacity-100"
            style={{ left: `${pct}%` }}
          />
        </div>
        <span className="w-9 text-[11px] text-[#b3b3b3]">{fmt(total)}</span>
      </div>

      <div className="order-2 flex shrink-0 flex-wrap items-center justify-between gap-3 max-lg:basis-full lg:justify-end">
        {(p.exportError || p.exportNotice) && (
          <p
            className={`absolute -top-9 right-4 max-w-md rounded-md border px-3 py-1.5 text-[11px] font-bold shadow-lg ${
              p.exportError
                ? "border-[#e6432d]/40 bg-[#2a1512] text-[#ff6b54]"
                : "border-amber-400/30 bg-[#241d10] text-amber-300"
            }`}
          >
            {p.exportError ?? p.exportNotice}
          </p>
        )}
        <button
          type="button"
          onClick={() => setMore((m) => !m)}
          aria-expanded={more}
          className="rounded-full bg-[#1a1a1a] px-3 py-2 text-[11px] font-bold text-[#d0d0d0] ring-1 ring-white/10 lg:hidden"
        >
          {more ? "Fewer options" : "Size and quality"}
        </button>
        <div
          className={`${more ? "flex" : "hidden"} flex-wrap items-center gap-3 max-lg:basis-full lg:contents`}
          data-testid="bar-options"
        >
          <div className="flex rounded-full bg-[#1a1a1a] p-0.5" role="group" aria-label="Video shape">
            {ASPECTS.map((a) => (
              <button
                key={a.id}
                onClick={() => p.setAspect(a.id)}
                title={a.hint}
                aria-pressed={p.aspect === a.id}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${p.aspect === a.id ? "bg-[#282828] text-white" : "text-[#8a8a8a] hover:text-white"}`}
              >
                <span className={`inline-block rounded-[2px] border border-current ${SHAPE[a.id]}`} />
                {a.label}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="export-fps">
            Frame rate
          </label>
          <select
            id="export-fps"
            value={p.exportFps}
            onChange={(e) => p.setExportFps(Number(e.target.value) as 24 | 30)}
            className="rounded-full bg-[#1a1a1a] px-3 py-1.5 text-[11px] font-bold text-[#d0d0d0] outline-none ring-1 ring-white/10"
          >
            <option value={30}>Smooth motion</option>
            <option value={24}>Film look</option>
          </select>
          <label className="sr-only" htmlFor="export-res">
            Export quality
          </label>
          <select
            id="export-res"
            value={p.exportRes}
            onChange={(e) => p.setExportRes(e.target.value as "720" | "1080" | "2160")}
            className="max-w-[210px] rounded-full bg-[#1a1a1a] px-3 py-1.5 text-[11px] font-bold text-[#d0d0d0] outline-none ring-1 ring-white/10"
          >
            {((p.show4k ? ["720", "1080", "2160"] : ["720", "1080"]) as ("720" | "1080" | "2160")[]).map((r) => (
              <option key={r} value={r}>
                {RES_LABEL[r]}
                {r === "1080" && p.proLock ? " (Pro)" : r === "2160" ? " (Studio)" : ""}
              </option>
            ))}
          </select>
          <button
            onClick={p.onExportAll}
            disabled={p.exporting}
            title="Export wide, vertical and square versions in one zip. Counts as one export."
            className="rounded-full bg-[#1a1a1a] px-3 py-2 text-[11px] font-bold text-[#d0d0d0] ring-1 ring-white/10 transition hover:text-white disabled:opacity-60"
          >
            All 3 sizes
          </button>
        </div>
        <button
          onClick={p.onExport}
          disabled={p.exporting}
          className="relative w-32 overflow-hidden rounded-full bg-[#1db954] px-5 py-2 text-xs font-black text-black transition hover:scale-105 hover:bg-[#1ed760] disabled:opacity-60"
        >
          {p.exporting && (
            <span
              className="absolute inset-y-0 left-0 bg-black/20"
              style={{ width: `${Math.round(p.exportProgress * 100)}%` }}
            />
          )}
          <span className="relative">
            {p.exporting ? `Exporting ${Math.round(p.exportProgress * 100)}%` : "Export MP4"}
          </span>
        </button>
      </div>
    </footer>
  );
}
