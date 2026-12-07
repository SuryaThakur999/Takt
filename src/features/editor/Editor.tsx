import Thumb from "../../components/Thumb";
import VoiceInput from "../home/VoiceInput";
import { applyFacts, approvalHtml, parseFacts } from "../../lib/plan/review";
import { personalize, withName } from "../../lib/plan/personalize";
import { downloadBlob } from "../../lib/render/exporter";
import { useEffect, useMemo, useRef, useState } from "react";
import type { EditPlan, MediaAsset, PlanStyle, RegimeId } from "../../lib/types";
import { filmLabel } from "../../lib/types";
import { rewriteDrafts, tidySay, TXT } from "../../lib/plan/story";
import { KIND_LABEL, planEdit, REGIMES, understand } from "../../lib/plan/planner";
import { makePlaceholderClips } from "../../lib/render/media";
import { saveAsTemplate } from "../../stores/store";
import { loadKit, saveKit, type Kit } from "../../stores/kit";
import { detectOnsets, snapScenesToOnsets } from "../../lib/render/onset";
import Preview from "./Preview";
import PeakBar from "./PeakBar";

interface Props {
  initialBrief?: string;
  initialPlan?: EditPlan | null;
  assets: MediaAsset[];
  setAssets: (a: MediaAsset[]) => void;
  undoPlan: EditPlan | null;
  setUndoPlan: (p: EditPlan | null) => void;
  plan: EditPlan | null;
  setPlan: (p: EditPlan | null) => void;
  playing: boolean;
  setPlaying: (b: boolean) => void;
  onPlayhead: (t: number) => void;
  projectName: string;
  loop: boolean;
  exporting: boolean;
  seekReq: { t: number; n: number } | null;
  mediaRef: { current: Map<string, HTMLImageElement | HTMLVideoElement> };
  onToast?: (text: string) => void;
  askKind?: boolean;
  onAskHandled?: () => void;
  onShuffle: () => void;
  onSeek0: () => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

async function readAsset(file: File): Promise<MediaAsset> {
  const url = URL.createObjectURL(file);
  const kind: MediaAsset["kind"] = file.type.startsWith("video")
    ? "video"
    : file.type.startsWith("audio")
      ? "audio"
      : "image";
  return new Promise((resolve) => {
    if (kind === "video") {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.src = url;
      v.onloadedmetadata = () =>
        resolve({
          id: uid(),
          name: file.name,
          kind,
          url,
          duration: v.duration || 5,
          width: v.videoWidth,
          height: v.videoHeight,
          size: file.size,
        });
      v.onerror = () =>
        resolve({ id: uid(), name: file.name, kind, url, duration: 5, width: 1920, height: 1080, size: file.size });
    } else if (kind === "audio") {
      const a = document.createElement("audio");
      a.preload = "metadata";
      a.src = url;
      a.onloadedmetadata = () =>
        resolve({
          id: uid(),
          name: file.name,
          kind,
          url,
          duration: a.duration || 0,
          width: 0,
          height: 0,
          size: file.size,
        });
      a.onerror = () =>
        resolve({ id: uid(), name: file.name, kind, url, duration: 0, width: 0, height: 0, size: file.size });
    } else {
      const img = new Image();
      img.src = url;
      img.onload = () =>
        resolve({
          id: uid(),
          name: file.name,
          kind,
          url,
          duration: 3,
          width: img.naturalWidth,
          height: img.naturalHeight,
          size: file.size,
        });
      img.onerror = () =>
        resolve({ id: uid(), name: file.name, kind, url, duration: 3, width: 1920, height: 1080, size: file.size });
    }
  });
}

const STYLE_LABEL: Record<PlanStyle, string> = { energetic: "Energetic", premium: "Premium", minimal: "Minimal" };
const STYLE_HINT: Record<PlanStyle, string> = {
  energetic: "Energetic: quick cuts, short word cards, bold color. Good for sales and launches.",
  premium: "Premium: slow, held shots and soft morphs. Good for products and luxury.",
  minimal: "Minimal: calm pace, clean type, plenty of space. Good for local business and stories.",
};
// Joins spoken pieces with a full stop, never doubling one the user already typed.
const joinSay = (...parts: (string | undefined)[]) =>
  tidySay(
    parts
      .filter((x): x is string => !!x)
      .map((x, i, a) => (i < a.length - 1 ? x.replace(/[.!?]+$/, "") + (/[!?]$/.test(x) ? "" : ".") : x))
      .join(" "),
  );

import { IMPORTED, applyVariant, isYoki, mixLabel, mixPlans, recipeById, type Variant } from "../../lib/plan/recipes";

const KIND_CHOICES: { regime: RegimeId; label: string; sub: string }[] = [
  { regime: "hero-reveal", label: "Show off a product", sub: "Slow, steady shots" },
  { regime: "word-volley", label: "Fast promo or sale", sub: "Quick word cards and clips" },
  { regime: "home-story", label: "Tell a story", sub: "Captioned moments" },
  { regime: "screen-bridge", label: "Explain an app", sub: "Screens and walkthroughs" },
];

export default function Editor(p: Props) {
  const [brief, setBrief] = useState(p.initialBrief ?? "");
  const [brandColor, setBrandColor] = useState<string | null>(null);
  const { undoPlan, setUndoPlan } = p;
  const [lenPick, setLenPick] = useState<number>(0);
  const [styleOverride, setStyleOverride] = useState<PlanStyle | "auto">("auto");
  const [savedTemplate, setSavedTemplate] = useState(false);
  const [asking, setAsking] = useState(!!p.askKind && !p.plan);
  const [changing, setChanging] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [needsReplan, setNeedsReplan] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLElement>(null);

  const audioAssets = useMemo(() => p.assets.filter((a) => a.kind === "audio"), [p.assets]);
  const visual = p.assets.filter((a) => a.kind !== "audio");
  const hasPlaceholders = p.assets.some((a) => a.placeholder);

  useEffect(() => {
    if (p.askKind) p.onAskHandled?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const scrollToPreview = () => previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  // Pressing play anywhere brings the preview into view the first time it is off screen.
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (p.playing && !wasPlaying.current && previewRef.current) {
      const r = previewRef.current.getBoundingClientRect();
      const host = previewRef.current.closest("main");
      const hostH = host?.clientHeight ?? window.innerHeight;
      if (r.top < 0 || r.bottom > hostH + 60) scrollToPreview();
    }
    wasPlaying.current = p.playing;
  }, [p.playing]);

  const watch = () => {
    scrollToPreview();
    p.onSeek0();
    p.setPlaying(true);
  };

  // R-AUD-02: onset-locked cutting. When an energetic film has a music bed, ~2/3 of
  // scene boundaries snap to detected onsets (17e-style, a per-film choice, never 100%).
  // Held-take regimes stay at 0%. The locked count is disclosed in Advanced details.
  const bed = audioAssets[0];
  useEffect(() => {
    const plan = p.plan;
    if (!plan || !bed || !plan.regime) return;
    if (plan.onsetLock?.assetId === bed.id) return;
    if (REGIMES[plan.regime].style !== "energetic") {
      // Held-take and slow films keep 0% locking on purpose; say so rather than stay silent.
      const none =
        "Music timing: 0 of the cuts are snapped to the beat, on purpose. This slow style rides its own rhythm and never the beat.";
      p.setPlan({
        ...plan,
        advanced: [...(plan.advanced ?? []).filter((a) => !a.startsWith("Music timing")), none],
        onsetLock: { assetId: bed.id, locked: 0, boundaries: Math.max(0, plan.scenes.length - 1) },
      });
      return;
    }
    let cancelled = false;
    detectOnsets(bed.url)
      .then((onsets) => {
        if (cancelled) return;
        const snapped = snapScenesToOnsets(plan.scenes, onsets);
        if (!snapped) {
          p.setPlan({
            ...plan,
            onsetLock: { assetId: bed.id, locked: 0, boundaries: Math.max(0, plan.scenes.length - 1) },
          });
          return;
        }
        const note = `Music timing: ${snapped.locked} of ${snapped.boundaries} cuts are snapped to the beat of your music (about two thirds, never all of them).`;
        const advanced = [...(plan.advanced ?? []).filter((a) => !a.startsWith("Music timing")), note];
        p.setPlan({
          ...plan,
          scenes: snapped.scenes,
          advanced,
          onsetLock: { assetId: bed.id, locked: snapped.locked, boundaries: snapped.boundaries },
        });
      })
      .catch(() => {
        if (!cancelled) p.setPlan({ ...plan, onsetLock: { assetId: bed.id, locked: 0, boundaries: 0 } });
      });
    return () => {
      cancelled = true;
    };
  }, [p.plan?.id, bed?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const slotTarget = useRef<string | null>(null); // open-slot scene waiting for a picked clip
  const addFiles = async (files: FileList | File[] | null) => {
    if (!files || !files.length) return;
    const next = await Promise.all(Array.from(files).map(readAsset));
    p.setAssets([...p.assets, ...next]);
    // A clip picked through an "Add your clip here" gap marker fills that scene directly.
    const sceneId = slotTarget.current;
    slotTarget.current = null;
    const clip = next.find((a) => a.kind !== "audio");
    if (sceneId && clip && p.plan) {
      const scenes = p.plan.scenes.map((s) =>
        s.id === sceneId ? { ...s, assetIds: [clip.id], flags: { ...(s.flags ?? {}), openSlot: false } } : s,
      );
      p.setPlan({ ...p.plan, scenes });
      p.onToast?.("Clip added to the gap scene");
      return;
    }
    if (p.plan) setNeedsReplan(true);
    p.onToast?.(`${next.length} file${next.length === 1 ? "" : "s"} added`);
  };

  const addPlaceholders = async () => {
    if (hasPlaceholders) return;
    const clips = await makePlaceholderClips();
    p.setAssets([...p.assets, ...clips]);
    if (p.plan) setNeedsReplan(true);
    p.onToast?.("3 sample clips added. Swap in your own footage any time");
  };

  const runPlan = (regime?: RegimeId, style?: PlanStyle) => {
    const text = brief.trim();
    const plan = planEdit(text, p.assets, style ?? (styleOverride === "auto" ? undefined : styleOverride), regime, {
      aspect: p.plan?.aspect && regime ? p.plan.aspect : undefined,
      duration: lenPick || undefined,
    });
    const typed = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Approved facts"]');
    const prevWithFacts = p.plan && typed ? { ...p.plan, facts: parseFacts(typed.value).join("\n") } : p.plan;
    const next = personalize({ ...plan, madeWith: p.plan?.madeWith }, prevWithFacts, kit, brandColor);
    if (p.plan) setUndoPlan(p.plan);
    p.setPlan(next);
    setAsking(false);
    setChanging(false);
    setNeedsReplan(false);
    setSavedTemplate(false);
    p.onToast?.("Plan ready. Press Watch your film");
  };

  const [rv, setRv] = useState<Variant["rhythm"]>(1);
  const [rAcc, setRAcc] = useState<NonNullable<Variant["accent"]>>("auto");
  const [rPlace, setRPlace] = useState<NonNullable<Variant["place"]>>("keep");
  const [rEnt, setREnt] = useState<Variant["entrance"]>("keep");
  const [intent, setIntent] = useState<string | null>(() => {
    try {
      const v = sessionStorage.getItem("takt.recipeIntent");
      if (v) sessionStorage.removeItem("takt.recipeIntent");
      return v;
    } catch {
      return null;
    }
  });
  const makeRecipe = (id: string) => {
    const rec = recipeById(id);
    if (p.plan?.story) {
      p.onToast?.("Story films keep their own structure. Recipes change media films, so this one stays as it is.");
      return;
    }
    if (!rec?.regime || !brief.trim()) {
      p.onToast?.("Describe your film first");
      return;
    }
    const base = planEdit(brief.trim(), p.assets, rec.style, rec.regime, {
      aspect: p.plan?.aspect,
      duration: lenPick || undefined,
    });
    const typed = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Approved facts"]');
    const prevWithFacts = p.plan && typed ? { ...p.plan, facts: parseFacts(typed.value).join("\n") } : p.plan;
    const next = applyVariant(
      personalize({ ...base, madeWith: p.plan?.madeWith }, prevWithFacts, kit, brandColor),
      rec,
      { rhythm: rv, entrance: rEnt, accent: rAcc, place: rPlace },
      brief,
    );
    if (p.plan) setUndoPlan(p.plan);
    p.setPlan(next);
    setAsking(false);
    setChanging(false);
    setNeedsReplan(false);
    p.onToast?.(`Made in the ${rec.name} recipe`);
  };

  const [mixA, setMixA] = useState("hero_reveal"),
    [mixB, setMixB] = useState("word_volley"),
    [mixC, setMixC] = useState("");
  const makeMix = () => {
    if (!brief.trim()) {
      p.onToast?.("Describe your film first");
      return;
    }
    if (p.plan?.story) {
      p.onToast?.(
        "Story films keep their own structure. Recipes and mixes change media films, so this one stays as it is.",
      );
      return;
    }
    const ids = [mixA, mixB, mixC].filter(Boolean);
    const recs = ids.map((i) => recipeById(i)!).filter((r) => r && r.regime);
    if (recs.length < 2 || new Set(ids).size !== ids.length) {
      p.onToast?.("Pick different recipes for the hook and the proof");
      return;
    }
    const plans = recs.map((r) =>
      planEdit(brief.trim(), p.assets, r.style, r.regime!, { aspect: p.plan?.aspect, duration: lenPick || undefined }),
    );
    const typed = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Approved facts"]');
    const prevWithFacts = p.plan && typed ? { ...p.plan, facts: parseFacts(typed.value).join("\n") } : p.plan;
    const mixed = personalize({ ...mixPlans(plans, recs), madeWith: p.plan?.madeWith }, prevWithFacts, kit, brandColor);
    const next = applyVariant(mixed, recs[0], { rhythm: rv, entrance: rEnt, accent: rAcc, place: rPlace }, brief);
    next.recipe = { id: "mix:" + ids.join("+"), rhythm: rv, entrance: rEnt };
    next.rationale = next.rationale.map((r) =>
      r.startsWith('Recipe "') ? r.replace(/^Recipe "[^"]+"/, `Mix "${mixLabel(recs)}"`) : r,
    );
    if (p.plan) setUndoPlan(p.plan);
    p.setPlan(next);
    setAsking(false);
    setChanging(false);
    setNeedsReplan(false);
    p.onToast?.(`Mixed: ${mixLabel(recs)}`);
  };

  const generate = () => {
    if (!brief.trim()) {
      p.onToast?.("Describe your edit first");
      return;
    }
    if (intent) {
      const id = intent;
      setIntent(null);
      makeRecipe(id);
      return;
    }
    if (understand(brief).confidence === "low" && styleOverride === "auto") {
      setAsking(true);
      return;
    }
    runPlan();
  };

  const plan = p.plan;
  const emptyTray = visual.length === 0;
  const heardLine = plan?.heard?.line;

  // Name the business/product: used on the title cards and the end card.
  const patchName = (name: string) => {
    if (!plan) return;
    p.setPlan(withName(plan, name));
  };
  // Saved business (only what the user chose to save): name and closing line, reused on new films.
  const [kit, setKit] = useState<Kit | null>(() => loadKit());
  const saveThisKit = () => {
    if (!plan?.heard?.brand) return;
    const end = plan.scenes.find((s) => s.kind === "endCard");
    const line = end?.caption && !/\[[^\]]*\]/.test(end.caption) ? end.caption : undefined;
    const k = { name: plan.heard.brand, line, color: brandColor ?? kit?.color };
    saveKit(k);
    setKit(k);
    p.onToast?.(`Saved ${k.name}. New films start with this name${line ? " and closing line" : ""}`);
  };
  const paint = (color: string) => {
    if (!plan) return;
    setBrandColor(color);
    p.setPlan({ ...plan, scenes: plan.scenes.map((s) => ({ ...s, accent: color })) });
  };
  const forgetKit = () => {
    saveKit(null);
    setKit(null);
    p.onToast?.("Forgot the saved business");
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 md:px-8 [&>section]:scroll-mt-20">
      {/* Result first: the film and its scenes sit above the inputs once a plan exists */}
      <section className="rounded-xl bg-[#181818] p-4 md:p-6" data-coach="media">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black">Your media</h2>
          <div className="flex gap-2">
            <button
              onClick={() => fileInput.current?.click()}
              className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold transition hover:border-white"
            >
              + Add media
            </button>
            <button
              onClick={addPlaceholders}
              disabled={hasPlaceholders}
              className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold transition hover:border-white disabled:opacity-40"
              title="Fills the tray with 3 labelled sample clips so you can try Takt without footage"
            >
              Use placeholder clips
            </button>
          </div>
          <input
            ref={fileInput}
            type="file"
            multiple
            accept="video/*,image/*,audio/*"
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>
        {p.assets.length === 0 ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
            className="mt-4 flex w-full flex-col items-center gap-2 rounded-lg border border-dashed border-white/15 px-4 py-8 text-center text-[#8a8a8a]"
          >
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor">
              <path d="M12 3l5 5h-3v6h-4V8H7l5-5zM5 19h14v2H5z" />
            </svg>
            <button onClick={() => fileInput.current?.click()} className="text-sm font-bold text-white hover:underline">
              Drop videos, photos or audio here, or click to browse
            </button>
            <span className="text-xs">No footage yet? Press "Use placeholder clips" and add yours later.</span>
            <span className="mt-1 text-xs text-[#b3b3b3]">
              Your photos and videos stay on this computer. Nothing is uploaded.
            </span>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-3">
            {p.assets.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-md bg-[#282828] py-1.5 pl-2 pr-3">
                <span className="flex h-8 w-8 items-center justify-center rounded bg-[#1a1a1a] text-[10px] font-black uppercase text-[#1ed760]">
                  {a.placeholder ? "DEMO" : a.kind === "video" ? "VID" : a.kind === "audio" ? "AUD" : "IMG"}
                </span>
                <div>
                  <p className="max-w-[160px] truncate text-xs font-bold">{a.name}</p>
                  <p className="text-[10px] text-[#8a8a8a]">
                    {a.placeholder
                      ? "Placeholder"
                      : `${a.duration.toFixed(1)}s${a.kind !== "audio" ? ` · ${a.width}×${a.height}` : ""}`}
                  </p>
                </div>
                <button
                  onClick={() => {
                    URL.revokeObjectURL(a.url);
                    p.mediaRef.current.delete(a.id);
                    p.setAssets(p.assets.filter((x) => x.id !== a.id));
                    if (p.plan) setNeedsReplan(true);
                  }}
                  className="ml-1 text-[#8a8a8a] hover:text-white"
                  title="Remove"
                  aria-label={`Remove ${a.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {audioAssets.length > 0 && (
          <div className="mt-3">
            <p className="mb-2 text-xs text-[#8a8a8a]">
              Music: {audioAssets[0].name}. Mixed into the export and faded out across the end card.
            </p>
            <PeakBar url={audioAssets[0].url} />
          </div>
        )}
      </section>

      {/* Step 2: describe */}
      <section className="rounded-xl bg-[#181818] p-4 md:p-6" data-coach="brief">
        <h2 className="text-lg font-black">Describe your film</h2>
        {intent && recipeById(intent) && (
          <p data-testid="recipe-intent" className="mt-2 text-xs font-bold text-[#1db954]">
            Recipe chosen: {recipeById(intent)!.name}. Describe your film and press Make my video.
          </p>
        )}
        <textarea
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          rows={3}
          aria-label="Describe your film"
          placeholder="A warm 30-second promo for my flower shop Blumen Margit. Show the bouquets and end with opening hours."
          className="mt-4 w-full resize-none rounded-lg bg-[#0f0f0f] p-4 text-sm text-white outline-none ring-1 ring-white/10 placeholder:text-[#8a8a8a] focus:ring-2 focus:ring-[#1ed760]"
        />
        <VoiceInput onText={(t) => setBrief((b) => (b.trim() ? b.trim() + " " : "") + t)} />
        <p className="mt-2 text-xs text-[#8a8a8a]">
          Say who it is for, how it should feel, how long, and how it should end. Mention TikTok or Reels for a vertical
          film.
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(["auto", "energetic", "premium", "minimal"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStyleOverride(st)}
                title={
                  st === "auto" ? "Takt reads your description and picks the mood. It tells you why." : STYLE_HINT[st]
                }
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  styleOverride === st
                    ? "bg-[#1db954] text-black"
                    : "border border-white/20 text-[#b3b3b3] hover:border-white hover:text-white"
                }`}
              >
                {st === "auto" ? "Auto style" : STYLE_LABEL[st]}
              </button>
            ))}
            <span className="mx-1 hidden h-6 w-px self-center bg-white/15 sm:block" aria-hidden />
            {(
              [
                [0, "Any length"],
                [7, "7 s"],
                [15, "15 s"],
                [30, "30 s"],
              ] as const
            ).map(([n, label]) => (
              <button
                key={n}
                onClick={() => {
                  setLenPick(n);
                  if (plan) setNeedsReplan(true);
                }}
                aria-pressed={lenPick === n}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  lenPick === n
                    ? "bg-white text-black"
                    : "border border-white/20 text-[#b3b3b3] hover:border-white hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            data-coach="plan"
            onClick={generate}
            aria-disabled={!brief.trim()}
            className={`rounded-full bg-[#1db954] px-6 py-2.5 text-sm font-black text-black transition ${brief.trim() ? "hover:scale-105 hover:bg-[#1ed760]" : "opacity-50"}`}
          >
            {plan ? "Re-plan" : "Make my video"}
          </button>
        </div>

        {asking && (
          <div className="anim-fade-up mt-4 rounded-lg bg-[#0f0f0f] p-4" role="group" aria-label="One question">
            {understand(brief).language === "other" && (
              <p className="mb-2 text-xs text-[#d0d0d0]">
                Takt reads English best for now, so it did not guess at your words. Pick the closest type below, then
                type your business name and closing line in the fields that appear.
              </p>
            )}
            <p className="text-sm font-bold">I could not tell what kind of film this is. Which is closest?</p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {KIND_CHOICES.map((c) => (
                <button
                  key={c.regime}
                  onClick={() => runPlan(c.regime)}
                  className="rounded-lg bg-[#1f1f1f] p-3 text-left transition hover:bg-[#282828]"
                >
                  <span className="block text-sm font-bold">{c.label}</span>
                  <span className="block text-xs text-[#b3b3b3]">{c.sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {plan && heardLine !== undefined && (
          <div className="anim-fade-up mt-4 rounded-lg bg-[#0f0f0f] p-4" data-testid="heard">
            <p className="text-sm text-white">
              <span className="font-black text-[#1ed760]">I heard: </span>
              {heardLine || "not much yet. Add who it is for and how it should feel"}
            </p>
            <p className="mt-1 text-xs text-[#b3b3b3]">
              Picked: <b className="text-white">{STYLE_LABEL[plan.heard?.style ?? plan.style]}</b> mood ·{" "}
              <b className="text-white">{plan.regime ? REGIMES[plan.regime].name : "Custom"}</b> ·{" "}
              <b className="text-white">{plan.aspect ?? "16:9"}</b>
              {plan.aspect === "9:16" && plan.heard?.aspectHint === "9:16"
                ? " (you mentioned a vertical platform)"
                : ""}
              .{" "}
              <button
                onClick={() => setChanging(!changing)}
                className="font-bold text-[#1ed760] underline-offset-2 hover:underline"
              >
                {changing ? "Close" : "Change"}
              </button>
            </p>
            <p className="mt-1 text-xs text-[#8a8a8a]">{plan.heard?.styleWhy}.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label htmlFor="brand-name" className="text-xs font-bold text-[#b3b3b3]">
                Business or product name
              </label>
              <input
                id="brand-name"
                defaultValue={plan.heard?.brand ?? ""}
                key={plan.id}
                onChange={(e) => patchName(e.target.value)}
                placeholder="Add one. It opens and closes the film"
                className="min-w-0 flex-1 rounded-md bg-[#1a1a1a] px-3 py-1.5 text-xs font-bold text-white outline-none ring-1 ring-white/10 placeholder:font-normal placeholder:text-[#8a8a8a] focus:ring-[#1ed760]"
              />
              <span className="text-[10px] text-[#8a8a8a]">
                {plan.heard?.brand
                  ? plan.rationale.some((r) => r.startsWith("Used your saved business"))
                    ? "Your saved business - edit to change it"
                    : "Taken from your description - edit if it is wrong"
                  : "No name found yet - type one"}
              </span>
              {plan.heard?.brand && kit?.name !== plan.heard.brand && (
                <button
                  onClick={saveThisKit}
                  className="rounded-full border border-white/20 px-3 py-1 text-[11px] font-bold text-[#b3b3b3] hover:border-white hover:text-white"
                >
                  Remember this business
                </button>
              )}
              {kit && kit.name === plan.heard?.brand && (
                <span className="text-[11px] text-[#8a8a8a]">
                  Saved on this computer.{" "}
                  <button onClick={forgetKit} className="font-bold text-[#1ed760] hover:underline">
                    Forget
                  </button>
                </span>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-[#b3b3b3]">
              <label htmlFor="brand-color" className="font-bold">
                Brand color
              </label>
              <input
                id="brand-color"
                type="color"
                value={brandColor ?? kit?.color ?? plan.scenes[0]?.accent ?? "#1ed760"}
                onChange={(e) => paint(e.target.value)}
                className="h-7 w-10 cursor-pointer rounded bg-transparent"
              />
              <span className="text-[11px] text-[#8a8a8a]">
                Colors the accents in every scene. Press "Remember this business" to keep it for next time.
              </span>
            </div>
            <details className="mt-3 rounded-lg bg-[#0f0f0f] p-3" data-testid="facts">
              <summary className="cursor-pointer text-xs font-bold text-[#b3b3b3]">
                Facts you can stand behind (optional)
              </summary>
              <p className="mt-2 text-[11px] text-[#8a8a8a]">
                One per line, such as a customer count or a review quote. Takt uses only these for proof points and
                never makes up numbers.
              </p>
              <textarea
                aria-label="Approved facts"
                defaultValue={plan.facts ?? ""}
                onBlur={(e) => {
                  const f = parseFacts(e.target.value);
                  if (f.join("\n") !== (plan.facts ?? "")) p.setPlan(applyFacts(plan, f));
                }}
                rows={3}
                className="mt-2 w-full rounded-md bg-[#1a1a1a] p-2 text-xs text-white outline-none ring-1 ring-white/10 focus:ring-[#1ed760]"
              />
              <button
                onClick={() => {
                  const ta = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Approved facts"]');
                  const typedFacts = ta ? parseFacts(ta.value) : parseFacts(plan.facts ?? "");
                  const withFacts = typedFacts.join("\n") === (plan.facts ?? "") ? plan : applyFacts(plan, typedFacts);
                  if (withFacts !== plan) p.setPlan(withFacts);
                  downloadBlob(
                    new Blob([approvalHtml(withFacts)], { type: "text/html" }),
                    `${(plan.name ?? "film").replace(/[^\w]+/g, "-").toLowerCase()}-approval.html`,
                  );
                  p.onToast?.("Saved an approval page you can send to anyone");
                }}
                className="mt-2 rounded-full border border-white/20 px-3 py-1 text-[11px] font-bold text-[#b3b3b3] hover:border-white hover:text-white"
              >
                Save approval page
              </button>
            </details>
            {undoPlan && p.plan && undoPlan !== p.plan && (
              <p className="mt-3 text-xs text-[#b3b3b3]">
                Plan changed.{" "}
                <button
                  onClick={() => {
                    p.setPlan(undoPlan);
                    setUndoPlan(null);
                    p.onToast?.("Back to your previous plan and edits");
                  }}
                  className="font-bold text-[#1ed760] hover:underline"
                >
                  Undo, keep my earlier edits
                </button>
              </p>
            )}
            {changing && (
              <div className="mt-3 flex flex-wrap gap-2">
                {(Object.keys(REGIMES) as RegimeId[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => runPlan(r, REGIMES[r].style)}
                    title={REGIMES[r].blurb}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${plan.regime === r ? "bg-[#1db954] text-black" : "border border-white/20 text-[#b3b3b3] hover:border-white hover:text-white"}`}
                  >
                    {REGIMES[r].name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {plan && (emptyTray || needsReplan) && (
        <div
          className="anim-fade-up flex scroll-mt-24 flex-wrap items-center gap-3 rounded-lg border border-amber-400/30 bg-[#241d10] px-4 py-3 text-sm text-amber-200"
          role="status"
        >
          <span className="min-w-0 basis-full sm:basis-0 sm:flex-1">
            {needsReplan && !emptyTray
              ? "Your media changed. Re-plan to use it."
              : "No footage yet. We'll plan with placeholders. Add media anytime to re-plan."}
          </span>
          {needsReplan && !emptyTray ? (
            <button
              onClick={() => runPlan(plan.regime, plan.style)}
              className="rounded-full bg-amber-300 px-4 py-1.5 text-xs font-black text-black"
            >
              Re-plan with my media
            </button>
          ) : (
            <>
              <button
                onClick={() => fileInput.current?.click()}
                className="rounded-full bg-amber-300 px-4 py-1.5 text-xs font-black text-black"
              >
                Add media
              </button>
              <button
                onClick={addPlaceholders}
                disabled={hasPlaceholders}
                className="rounded-full border border-amber-300/50 px-4 py-1.5 text-xs font-bold disabled:opacity-40"
              >
                Use placeholder clips
              </button>
            </>
          )}
        </div>
      )}
      {plan &&
        !emptyTray &&
        !needsReplan &&
        (() => {
          const clips = p.assets.filter((a) => a.kind !== "audio").length;
          const media = plan.scenes.filter((sc) => sc.assetIds.length > 0).length;
          return clips > 0 && clips < media ? (
            <p className="text-xs text-[#b3b3b3]" role="note">
              You have {clips} clip{clips === 1 ? "" : "s"} for {media} scenes, so some clips repeat. Add more for
              variety.
            </p>
          ) : null;
        })()}

      {/* Step 3: preview comes first, above the scene list */}
      {plan && (
        <section ref={previewRef} id="preview" className="order-first scroll-mt-16 rounded-xl bg-[#181818] p-4 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black">Your film</h2>
            <span className="rounded-full bg-[#1db954]/15 px-3 py-1 text-xs font-bold text-[#1ed760]">
              {filmLabel(plan)} · {plan.aspect ?? "16:9"}
            </span>
          </div>
          <Preview
            plan={plan}
            assets={p.assets}
            playing={p.playing}
            loop={p.loop}
            exporting={p.exporting}
            seekReq={p.seekReq}
            onPlayhead={p.onPlayhead}
            onEnded={() => p.setPlaying(false)}
            onWatch={watch}
            mediaRef={p.mediaRef}
          />
          <p className="mt-3 text-center text-xs text-[#8a8a8a]">
            Press play at the bottom or on the picture. Change any scene below, then export.
          </p>
        </section>
      )}

      {plan && (
        <section className="anim-fade-up order-first rounded-xl bg-[#181818] p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black">Scenes</h2>
            <div className="flex gap-2">
              <button
                onClick={p.onShuffle}
                className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold transition hover:border-white"
                title={
                  p.plan?.story
                    ? "Same story, a different moving object"
                    : "Re-plan the same description as a different video type"
                }
              >
                Try a different style
              </button>
              {p.plan?.story && (
                <>
                  <button
                    onClick={() => {
                      const pl = p.plan!;
                      p.setUndoPlan(pl);
                      p.setPlan(rewriteDrafts(pl));
                    }}
                    className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold transition hover:border-white"
                    title="New draft lines. Lines you edited stay as they are."
                  >
                    Rewrite lines
                  </button>
                  <label className="flex items-center gap-2 text-xs text-[#b3b3b3]">
                    Draft language
                    <select
                      aria-label="Draft language"
                      value={p.plan.story.resolvedLang ?? "en"}
                      onChange={(e) => {
                        const pl = p.plan!;
                        p.setUndoPlan(pl);
                        p.setPlan(rewriteDrafts(pl, { lang: e.target.value as "en" | "de" }));
                      }}
                      className="rounded-full border border-white/20 bg-transparent px-3 py-1 text-xs font-bold text-white"
                    >
                      <option value="en" className="bg-[#181818]">
                        English
                      </option>
                      <option value="de" className="bg-[#181818]">
                        Deutsch
                      </option>
                    </select>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#b3b3b3]">
                    <input
                      type="checkbox"
                      className="accent-[#1db954]"
                      checked={p.plan.story.label !== false}
                      onChange={(e) => p.setPlan({ ...p.plan!, story: { ...p.plan!.story!, label: e.target.checked } })}
                    />
                    {p.plan.story.resolvedLang === "de"
                      ? 'Entwurfszeilen im Film mit "Entwurf von Takt" markieren'
                      : 'Mark draft lines "Draft by Takt" in the film'}
                  </label>
                </>
              )}
            </div>
          </div>
          <div className="mt-3 rounded-lg bg-[#0f0f0f] p-4" data-testid="recipes">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8a8a8a]">Make this film in a recipe</h3>
              <div className="flex gap-3 text-xs text-[#b3b3b3]">
                <label className="flex items-center gap-1">
                  Rhythm
                  <select
                    aria-label="Recipe rhythm"
                    value={rv}
                    onChange={(e) => setRv(Number(e.target.value) as Variant["rhythm"])}
                    className="rounded bg-[#1f1f1f] px-1 py-0.5"
                  >
                    <option value={0.7}>Faster</option>
                    <option value={1}>As studied</option>
                    <option value={1.4}>Slower</option>
                  </select>
                </label>
                <label className="flex items-center gap-1">
                  Words
                  <select
                    aria-label="Recipe entrance"
                    value={rEnt}
                    onChange={(e) => setREnt(e.target.value as Variant["entrance"])}
                    className="rounded bg-[#1f1f1f] px-1 py-0.5"
                  >
                    <option value="keep">As recipe</option>
                    <option value="hard_word_cards">Hard cards</option>
                    <option value="type_on_chars_4f">Type on</option>
                    <option value="stacked_heavy">Heavy stacked</option>
                  </select>
                </label>
                <label className="flex items-center gap-1">
                  Colours
                  <select
                    aria-label="Recipe colours"
                    value={rAcc}
                    onChange={(e) => setRAcc(e.target.value as NonNullable<Variant["accent"]>)}
                    className="rounded bg-[#1f1f1f] px-1 py-0.5"
                  >
                    <option value="auto">As planned</option>
                    <option value="amber">Amber and coral</option>
                    <option value="cool">Teal and blue</option>
                    <option value="mono">White only</option>
                  </select>
                </label>
                <label className="flex items-center gap-1">
                  Captions
                  <select
                    aria-label="Recipe captions"
                    value={rPlace}
                    onChange={(e) => setRPlace(e.target.value as NonNullable<Variant["place"]>)}
                    className="rounded bg-[#1f1f1f] px-1 py-0.5"
                  >
                    <option value="keep">Lower left</option>
                    <option value="center">Centre</option>
                    <option value="right">Right</option>
                    <option value="split_flank">Alternate sides</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {IMPORTED.map((r) => (
                <button
                  key={r.id}
                  onClick={() => makeRecipe(r.id)}
                  aria-pressed={p.plan?.recipe?.id === r.id}
                  title={r.approx ?? `From ${r.films.join(", ")}`}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition ${p.plan?.recipe?.id === r.id ? "border-[#1db954] text-[#1db954]" : "border-white/20 hover:border-white"}`}
                >
                  {r.name}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#b3b3b3]" data-testid="mix">
              <span className="font-bold uppercase tracking-wider text-[#8a8a8a]">Mix</span>
              {(
                [
                  ["Hook from", mixA, setMixA, false],
                  ["Proof from", mixB, setMixB, false],
                  ["More proof from", mixC, setMixC, true],
                ] as const
              ).map(([l, v, set, opt]) => (
                <label key={l} className="flex items-center gap-1">
                  {l}
                  <select
                    aria-label={l}
                    value={v}
                    onChange={(e) => set(e.target.value)}
                    className="rounded bg-[#1f1f1f] px-1 py-0.5"
                  >
                    {opt && <option value="">None</option>}
                    {IMPORTED.filter((r) => !isYoki(r)).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <button
                onClick={makeMix}
                className="rounded-full border border-white/20 px-3 py-1 font-bold text-white transition hover:border-white"
              >
                Mix recipes
              </button>
            </div>
            {plan?.story && (
              <p data-testid="recipe-story-note" className="mt-2 text-[11px] font-bold text-amber-300">
                This is a story film. It keeps its own structure, so recipes and mixes do not change it. They apply to
                media films.
              </p>
            )}
            <p className="mt-2 text-[11px] text-[#8a8a8a]">
              Same words and media, a different structure. Cut rate comes from the study; easings and fonts are
              interpretation, not measured.
            </p>
          </div>
          <details className="mt-3 rounded-lg bg-[#0f0f0f] p-4">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-[#8a8a8a]">
              Why Takt chose this:{" "}
              <span className="font-normal normal-case tracking-normal text-[#b3b3b3]">
                {plan.rationale[1] ?? plan.rationale[0]}
              </span>
            </summary>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-[#d0d0d0]">
              {plan.rationale.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </details>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[#b3b3b3]">
            <input
              type="checkbox"
              checked={advanced}
              onChange={(e) => setAdvanced(e.target.checked)}
              className="accent-[#1db954]"
            />
            Show technical notes
          </label>
          {advanced && plan.advanced && (
            <ul
              className="mt-2 list-disc space-y-1 rounded-lg bg-[#0f0f0f] p-4 pl-8 text-[11px] text-[#8a8a8a]"
              data-testid="advanced"
            >
              {plan.advanced.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
          {plan.story && (
            <p className="mt-3 rounded-lg bg-[#0f0f0f] p-3 text-xs text-[#b3b3b3]" data-testid="story-note">
              {TXT[plan.story.resolvedLang === "de" ? "de" : "en"].note}
            </p>
          )}
          <div className="mt-4 space-y-2">
            {plan.scenes.map((s, i) => {
              const isType =
                s.kind === "wordCard" || s.kind === "buildTeardown" || s.kind === "endCard" || s.kind === "motif";
              const text = isType ? s.words.join(" ") : (s.caption ?? "");
              const update = (patch: Partial<typeof s>) => {
                const scenes = plan.scenes.map((x) => (x.id === s.id ? { ...x, ...patch } : x));
                const totalDuration = Math.round(scenes.reduce((a, x) => a + x.duration, 0) * 10) / 10;
                p.setPlan({ ...plan, scenes, totalDuration });
              };
              const move = (dir: -1 | 1) => {
                const j = i + dir;
                if (j < 0 || j >= plan.scenes.length) return;
                const scenes = [...plan.scenes];
                [scenes[i], scenes[j]] = [scenes[j], scenes[i]];
                p.setPlan({ ...plan, scenes });
              };
              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-[#0f0f0f] p-3 sm:flex-nowrap"
                >
                  <div className="flex w-6 flex-col items-center text-[#8a8a8a]">
                    <button
                      onClick={() => move(-1)}
                      className="hover:text-white"
                      title="Move up"
                      aria-label="Move scene up"
                    >
                      ▲
                    </button>
                    <span className="text-xs font-bold">{i + 1}</span>
                    <button
                      onClick={() => move(1)}
                      className="hover:text-white"
                      title="Move down"
                      aria-label="Move scene down"
                    >
                      ▼
                    </button>
                  </div>
                  {s.assetIds.length === 0 ? (
                    <Thumb
                      art={s.kind !== "motif" && s.kind !== "endCard" ? true : false}
                      plan={{
                        ...plan,
                        scenes: [{ ...s, transitionIn: "hardCut" }],
                        totalDuration: s.duration,
                        madeWith: false,
                      }}
                      width={160}
                      height={90}
                      at={Math.max(s.duration * 0.75, 0.1)}
                      className="hidden aspect-video w-24 shrink-0 rounded sm:block"
                    />
                  ) : (
                    (() => {
                      const a = p.assets.find((x) => s.assetIds.includes(x.id));
                      const cls = "hidden aspect-video w-24 shrink-0 rounded object-cover sm:block";
                      if (a && a.kind === "image") return <img src={a.url} alt="" className={cls} />;
                      if (a && a.kind === "video")
                        return (
                          <video
                            src={`${a.url}#t=0.4`}
                            muted
                            playsInline
                            preload="metadata"
                            aria-hidden="true"
                            className={cls}
                          />
                        );
                      return <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: s.accent }} />;
                    })()
                  )}
                  <div className="min-w-0 flex-1 basis-40">
                    <input
                      value={text}
                      onChange={(e) => {
                        const v = e.target.value;
                        update(
                          isType
                            ? {
                                words: v
                                  .replace(/\s{2,}/g, " ")
                                  .replace(/^\s+/, "")
                                  .split(" "),
                                intent: p.plan?.story
                                  ? TXT[p.plan.story.resolvedLang === "de" ? "de" : "en"].i.ownWording
                                  : "Your own wording.",
                                vo: s.kind === "endCard" ? joinSay(v.trim(), s.caption) : v.trim(),
                                ...(s.flags?.draft ? { flags: { ...s.flags, draft: false } } : {}),
                                ...(s.flags?.slot && v.trim()
                                  ? { flags: { ...s.flags, slot: false }, vo: v.trim() }
                                  : {}),
                              }
                            : { caption: v, intent: "Your own wording." },
                        );
                      }}
                      aria-label={`Scene ${i + 1} text`}
                      placeholder={isType ? `Scene ${i + 1} title` : "Caption (optional)"}
                      className="w-full bg-transparent text-sm font-bold text-white outline-none placeholder:text-[#8a8a8a]"
                    />
                    {s.kind === "endCard" && (
                      <input
                        value={s.caption ?? ""}
                        onChange={(e) =>
                          update({
                            caption: e.target.value,
                            vo: joinSay(s.words.join(" ").trim(), e.target.value.trim()),
                          })
                        }
                        aria-label="End card line"
                        placeholder="Line under the name (hours, website, offer)"
                        className="mt-1 w-full bg-transparent text-xs text-[#d0d0d0] outline-none placeholder:text-[#8a8a8a]"
                      />
                    )}
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span
                        className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-[#8a8a8a]"
                        title="Optional words for you to say or record yourself. They are not in the exported film."
                      >
                        Words to say
                      </span>
                      {plan.story ? (
                        <span
                          aria-label={`Scene ${i + 1} words to say`}
                          title="Follows the text of the scene. Edit the scene text to change it."
                          className="w-full text-xs italic text-[#d0d0d0]"
                        >
                          {tidySay(s.vo ?? "") || "(no words in this scene)"}
                        </span>
                      ) : (
                        <input
                          value={s.vo ?? ""}
                          onChange={(e) => update({ vo: e.target.value })}
                          aria-label={`Scene ${i + 1} words to say`}
                          placeholder="Optional. Not part of the exported film."
                          className="w-full bg-transparent text-xs italic text-[#d0d0d0] outline-none placeholder:font-normal placeholder:not-italic placeholder:text-[#6a6a6a]"
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#a0a0a0]">
                      <span className="font-bold text-[#8a8a8a]">
                        {plan.story?.resolvedLang === "de" ? "Was diese Szene macht: " : "What this scene does: "}
                      </span>
                      {s.intent}
                    </p>
                    {s.flags?.openSlot && (
                      <button
                        onClick={() => {
                          slotTarget.current = s.id;
                          fileInput.current?.click();
                        }}
                        className="mt-1 rounded-full border border-amber-300/60 px-3 py-1 text-[11px] font-bold text-amber-200 hover:border-amber-200"
                        title="This scene is a gap marker. It stays in the editor so you can see what is missing, and it is left out of the exported film until you add a clip."
                      >
                        Add your clip here
                      </button>
                    )}
                    {advanced && s.tech && <p className="mt-0.5 text-[10px] text-[#6a6a6a]">{s.tech}</p>}
                  </div>
                  <span className="shrink-0 rounded bg-[#282828] px-2 py-0.5 text-[10px] font-bold text-[#b3b3b3]">
                    {KIND_LABEL[s.kind]}
                  </span>
                  <div className="flex shrink-0 items-center gap-1 text-xs text-[#b3b3b3]">
                    <button
                      onClick={() => {
                        const floor = isType && s.kind !== "endCard" ? 0.5 : 0.2;
                        update({ duration: Math.max(floor, Math.round((s.duration - 0.2) * 10) / 10) });
                      }}
                      className="rounded px-1.5 py-0.5 hover:bg-[#282828]"
                      title="Shorter"
                      aria-label="Shorter"
                    >
                      −
                    </button>
                    <span className="w-10 text-right">{s.duration.toFixed(1)}s</span>
                    <button
                      onClick={() => update({ duration: Math.round((s.duration + 0.2) * 10) / 10 })}
                      className="rounded px-1.5 py-0.5 hover:bg-[#282828]"
                      title="Longer"
                      aria-label="Longer"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      const scenes = plan.scenes.filter((x) => x.id !== s.id);
                      const totalDuration = Math.round(scenes.reduce((a, x) => a + x.duration, 0) * 10) / 10;
                      p.setPlan({ ...plan, scenes, totalDuration });
                    }}
                    className="text-[#8a8a8a] hover:text-white"
                    title="Remove scene"
                    aria-label="Remove scene"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-2">
              <button
                onClick={() => {
                  saveAsTemplate(`${plan.name ?? (plan.regime ? REGIMES[plan.regime].name : "My")} style`, plan);
                  setSavedTemplate(true);
                  p.onToast?.("Saved to Video styles");
                }}
                className="self-start rounded-full border border-white/20 px-4 py-2 text-xs font-bold transition hover:border-white disabled:opacity-50"
                disabled={savedTemplate}
              >
                {savedTemplate ? "Saved to Video styles" : "Save as style"}
              </button>
              <label
                className="flex cursor-pointer items-center gap-2 text-xs text-[#b3b3b3]"
                title="A quiet pad and soft whooshes at the cuts, made by Takt on your device. Not used when you add your own music."
              >
                <input
                  type="checkbox"
                  checked={plan.soundBed !== false}
                  onChange={(e) => p.setPlan({ ...plan, soundBed: e.target.checked })}
                  className="accent-[#1db954]"
                />
                Soft sound bed made by Takt (replaced by your own music)
              </label>
              <label
                className="flex cursor-pointer items-center gap-2 text-xs text-[#b3b3b3]"
                title="A small credit on the last frame. Untick it to remove it."
              >
                <input
                  type="checkbox"
                  checked={plan.madeWith === true}
                  onChange={(e) => p.setPlan({ ...plan, madeWith: e.target.checked })}
                  className="accent-[#1db954]"
                />
                Add a small "Made with Takt" line on the end card
              </label>
            </div>
            <button
              onClick={watch}
              className="rounded-full bg-[#1db954] px-6 py-3 text-sm font-black text-black transition hover:scale-105 hover:bg-[#1ed760]"
            >
              Looks good, watch it
            </button>
          </div>
          <p className="mt-3 text-xs text-[#8a8a8a]">
            Takt plans every scene on this device. Your media never leaves this computer, and planning is free. Preview
            it, then export.
          </p>
        </section>
      )}
    </div>
  );
}
