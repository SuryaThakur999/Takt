import { useEffect, useMemo, useState } from "react";
import { builtInTemplates, loadFlags, setFlag } from "../../stores/store";
import type { EditPlan, Project, Template } from "../../lib/types";
import { filmLabel } from "../../lib/types";
import { NAME_MAX, LINE_MAX, storyPlan } from "../../lib/plan/story";
import Thumb from "../../components/Thumb";

function templatePlan(t: Template): EditPlan {
  return {
    id: t.id,
    brief: t.name,
    style: t.style,
    regime: t.regime,
    scenes: t.scenes,
    totalDuration: Math.round(t.scenes.reduce((a, s) => a + s.duration, 0) * 10) / 10,
    createdAt: t.createdAt,
    rationale: [],
    madeWith: false,
  };
}

interface Props {
  projects: Project[];
  onNewProject: (brief?: string) => void;
  onStory?: (s: import("../../lib/types").StoryInput) => void;
  onUseTemplate: (templateId: string) => void;
  openProject: (id: string) => void;
  profileName?: string | null;
}

// Starter ideas fill the box with a full example, so people see how much to say.
const PILLS: [string, string][] = [
  ["Shop promo", "A warm 20 second promo for my shop. Show the products and end with opening hours."],
  ["Seasonal sale", "A fast, bold 15 second sale film for my store, 30% off this weekend, end with Shop now."],
  ["Opening hours", "A friendly 12 second film for my cafe, show the interior and the coffee, end with opening hours."],
  ["Product teaser", "A calm, premium 20 second teaser for my new product, end with the product name."],
  ["App launch", "A 30 second launch film for my app, show the dashboard, energetic, end quiet."],
  ["TikTok reel", "A fast vertical reel for TikTok about my new collection, end with Follow us."],
];

export default function Home({ projects, onNewProject, onStory, onUseTemplate, openProject, profileName }: Props) {
  const [sName, setSName] = useState("");
  const [sWhat, setSWhat] = useState("");
  const [sType, setSType] = useState<"cafe" | "software" | "stay" | "other">("other");
  const [sLang, setSLang] = useState<"auto" | "en" | "de">("auto");
  const [sFeel, setSFeel] = useState<"calm" | "bold" | "playful" | "">("");
  const [sLine, setSLine] = useState("");
  const [sEnd, setSEnd] = useState("");
  const [text, setText] = useState("");
  const [returning] = useState(() => !!loadFlags().greeted);
  useEffect(() => {
    if (profileName) setFlag("greeted");
  }, [profileName]);
  const templates = builtInTemplates() as (ReturnType<typeof builtInTemplates>[number] & { description?: string })[];
  const samplePlan = useMemo(() => storyPlan({ name: "Sample name", type: "other", seed: 1 }), []);
  const recent = [...projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);

  return (
    <div className="min-h-full">
      {/* Hero: prompt box before anything else (Synthesia/Luma/Pika pattern) */}
      <section className="rounded-b-2xl bg-gradient-to-b from-[#1f3d2b] via-[#16301f] to-[#121212] px-4 pb-10 pt-24 md:px-8">
        <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,42rem)_1fr]">
          <div>
            {profileName && (
              <p className="anim-fade-up mb-2 text-sm font-bold text-[#b3b3b3]">
                {returning ? `Welcome back, ${profileName}` : `Welcome, ${profileName}`}
              </p>
            )}
            <p className="anim-fade-up text-sm font-bold uppercase tracking-widest text-[#1ed760]">
              Short, polished videos, in seconds
            </p>
            <h1
              className="anim-fade-up mt-3 max-w-2xl text-4xl font-black tracking-tight md:text-5xl"
              style={{ animationDelay: "60ms", textWrap: "balance" } as React.CSSProperties}
            >
              <span
                style={{
                  backgroundImage: "linear-gradient(90deg, #7c5cff, #ff5fa2)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                Describe
              </span>{" "}
              the edit. We{" "}
              <span
                style={{
                  backgroundImage: "linear-gradient(90deg, #7c5cff, #ff5fa2)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                cut
              </span>{" "}
              the film.
            </h1>
            <form
              className="anim-fade-up mt-8 max-w-2xl"
              style={{ animationDelay: "120ms" }}
              onSubmit={(e) => {
                e.preventDefault();
                const input = (e.currentTarget.elements.namedItem("brief") as HTMLInputElement).value.trim();
                onNewProject(input || undefined);
              }}
            >
              <div className="flex flex-col gap-2 rounded-3xl bg-[#1f1f1f] p-2 shadow-lg ring-1 ring-white/10 transition focus-within:ring-2 focus-within:ring-[#1ed760] sm:flex-row sm:items-center sm:rounded-full sm:pl-6">
                <textarea
                  name="brief"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
                    }
                  }}
                  rows={1}
                  aria-label="Describe your film"
                  placeholder="A warm 30-second promo for my flower shop, end with opening hours"
                  className="w-full resize-none bg-transparent px-4 py-2 text-sm text-white outline-none placeholder:text-[#8a8a8a] max-sm:min-h-16 sm:px-0"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-full bg-[#1db954] px-6 py-3 text-sm font-black text-black transition hover:scale-105 hover:bg-[#1ed760]"
                >
                  Make my video
                </button>
              </div>
              <p className="mt-3 flex items-center gap-2 text-xs text-[#b3b3b3]">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="currentColor">
                  <path d="M12 1 3 5v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V5l-9-4zm0 11h7c-.5 4-3.2 7.5-7 8.9V12H5V6.3l7-3.1V12z" />
                </svg>
                Your photos and videos stay on this computer. Nothing is uploaded.
              </p>
            </form>
            <div className="anim-fade-up mt-4 flex flex-wrap gap-2" style={{ animationDelay: "180ms" }}>
              {PILLS.map(([label, example]) => (
                <button
                  key={label}
                  type="button"
                  title={example}
                  onClick={() => {
                    setText(example);
                    (document.querySelector('[name="brief"]') as HTMLElement | null)?.focus();
                  }}
                  className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold text-[#b3b3b3] transition hover:border-white hover:text-white"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="hidden grid-cols-2 gap-3 xl:grid" aria-label="Style covers">
            {templates.slice(0, 4).map((t) => (
              <button
                key={t.id}
                onClick={() => onUseTemplate(t.id)}
                className="card-lift group relative overflow-hidden rounded-xl bg-[#181818] text-left shadow-xl"
                title={t.name}
              >
                <Thumb art live plan={templatePlan(t)} width={480} height={270} className="aspect-video w-full" />
                <span className="absolute bottom-2 left-3 text-xs font-black text-white drop-shadow">{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {recent.length > 0 && (
        <section className="px-4 pt-8 md:px-8" aria-label="Jump back in">
          <h2 className="mb-4 text-2xl font-black tracking-tight">Jump back in</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {recent.map((p) => (
              <button
                key={p.id}
                onClick={() => openProject(p.id)}
                className="card-lift group w-60 shrink-0 rounded-lg bg-[#181818] p-3 text-left"
              >
                <div className="relative mb-3 overflow-hidden rounded-md">
                  {p.plan ? (
                    <Thumb live plan={p.plan} width={480} height={270} className="aspect-video w-full" />
                  ) : (
                    <div className="aspect-video bg-[#282828]" />
                  )}
                  <span className="absolute bottom-2 right-2 flex h-9 w-9 translate-y-2 items-center justify-center rounded-full bg-[#1db954] text-black opacity-0 shadow-xl transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                    <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                </div>
                <p className="truncate text-sm font-bold">{p.name}</p>
                <p className="mt-0.5 text-xs text-[#b3b3b3]">{p.plan ? filmLabel(p.plan) : "Draft"}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {onStory && (
        <section className="px-4 pt-8 md:px-8" aria-label="Start from a name">
          <div className="grid gap-6 rounded-2xl bg-[#181818] p-5 ring-1 ring-white/10 xl:grid-cols-[minmax(0,42rem)_1fr]">
            <div>
              <h2 className="text-2xl font-black tracking-tight">No footage? Start from a name.</h2>
              <p className="mt-1 text-sm text-[#b3b3b3]">
                Type your brand name. Takt writes a short story and draws the film for you. Only the name is needed.
              </p>
              <form
                className="mt-4 grid gap-3 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (sName.trim())
                    onStory({
                      name: sName,
                      what: sWhat,
                      feel: sFeel,
                      type: sType,
                      lang: sLang,
                      line: sLine,
                      ending: sEnd,
                    });
                }}
              >
                <input
                  aria-label="Brand name"
                  maxLength={NAME_MAX}
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  placeholder="Brand name"
                  className="rounded-xl bg-[#2a2a2a] px-4 py-3 text-sm font-bold text-white outline-none placeholder:text-[#8a8a8a] focus:ring-2 focus:ring-[#1ed760] sm:col-span-2"
                />
                <p className="-mt-1 text-xs text-[#8a8a8a] sm:col-span-2" data-testid="name-note">
                  Up to {NAME_MAX} characters ({sName.length}/{NAME_MAX}). Long names are shown in full, on up to four
                  lines.{/[<>\[\]{}]/.test(sName) ? " The characters < > [ ] { } are left out of names." : ""}
                </p>
                <input
                  maxLength={LINE_MAX}
                  aria-label="What it is (optional)"
                  value={sWhat}
                  onChange={(e) => setSWhat(e.target.value)}
                  placeholder="What it is, in your words (optional)"
                  className="rounded-xl bg-[#2a2a2a] px-4 py-3 text-sm text-white outline-none placeholder:text-[#8a8a8a] focus:ring-2 focus:ring-[#1ed760]"
                />
                <label className="block text-xs font-bold text-[#b3b3b3]">
                  Kind of business
                  <span className="mt-1 block">
                    <select
                      aria-label="Kind of business"
                      value={sType}
                      onChange={(e) => setSType(e.target.value as typeof sType)}
                      className="w-full rounded-xl bg-[#2a2a2a] px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-[#1ed760]"
                    >
                      <option value="other">Something else</option>
                      <option value="cafe">Cafe or food</option>
                      <option value="software">Software or app</option>
                      <option value="stay">Hotel or stay</option>
                    </select>
                  </span>
                </label>
                <label className="block text-xs font-bold text-[#b3b3b3]">
                  Language of the draft lines
                  <span className="mt-1 block">
                    <select
                      aria-label="Draft language"
                      value={sLang}
                      onChange={(e) => setSLang(e.target.value as typeof sLang)}
                      className="w-full rounded-xl bg-[#2a2a2a] px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-[#1ed760]"
                    >
                      <option value="auto">Pick from my words</option>
                      <option value="en">English</option>
                      <option value="de">Deutsch</option>
                    </select>
                  </span>
                </label>
                <label className="block text-xs font-bold text-[#b3b3b3]">
                  Feeling (optional)
                  <span className="mt-1 block">
                    <select
                      aria-label="Feeling (optional)"
                      value={sFeel}
                      onChange={(e) => setSFeel(e.target.value as typeof sFeel)}
                      className="w-full rounded-xl bg-[#2a2a2a] px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-[#1ed760]"
                    >
                      <option value="">You choose</option>
                      <option value="calm">Calm</option>
                      <option value="bold">Bold</option>
                      <option value="playful">Playful</option>
                    </select>
                  </span>
                </label>
                <input
                  maxLength={LINE_MAX}
                  aria-label="A line you want said (optional)"
                  value={sLine}
                  onChange={(e) => setSLine(e.target.value)}
                  placeholder="A line you want said (optional)"
                  className="rounded-xl bg-[#2a2a2a] px-4 py-3 text-sm text-white outline-none placeholder:text-[#8a8a8a] focus:ring-2 focus:ring-[#1ed760]"
                />
                <input
                  maxLength={LINE_MAX}
                  aria-label="Closing line (optional)"
                  value={sEnd}
                  onChange={(e) => setSEnd(e.target.value)}
                  placeholder="Closing line: website, hours, offer (optional)"
                  className="rounded-xl bg-[#2a2a2a] px-4 py-3 text-sm text-white outline-none placeholder:text-[#8a8a8a] focus:ring-2 focus:ring-[#1ed760]"
                />
                <button
                  type="submit"
                  disabled={!sName.trim()}
                  className="rounded-full bg-[#1db954] px-6 py-3 text-sm font-black text-black transition enabled:hover:scale-105 disabled:opacity-40 sm:col-span-2"
                >
                  Write my story
                </button>
              </form>
              <p className="mt-3 text-xs text-[#8a8a8a]">
                The pictures are motion graphics drawn on your computer, not AI-generated video. Lines Takt writes are
                drafts, marked as such.
              </p>
            </div>
            <div className="hidden xl:block">
              <div className="overflow-hidden rounded-xl shadow-xl">
                <Thumb live plan={samplePlan} width={640} height={360} className="aspect-video w-full" at={2.2} />
              </div>
              <p className="mt-2 text-xs text-[#8a8a8a]">Example film from a sample name. Hover to play it.</p>
            </div>
          </div>
        </section>
      )}

      {/* Templates row */}
      <section className="px-4 pt-8 md:px-8">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl font-black tracking-tight">Start from a style</h2>
          <span className="text-xs font-bold uppercase tracking-wider text-[#8a8a8a]">13 built-in styles</span>
        </div>
        <div className="flex gap-4 overflow-x-auto pb-2">
          {templates.map((t) => (
            <button
              key={t.id}
              onClick={() => onUseTemplate(t.id)}
              className="card-lift group w-64 shrink-0 rounded-lg bg-[#181818] p-3 text-left"
            >
              <div className="relative mb-3 overflow-hidden rounded-md shadow-lg">
                <Thumb art live plan={templatePlan(t)} width={480} height={270} className="aspect-video w-full" />
                <span className="absolute bottom-2 right-2 flex h-9 w-9 translate-y-2 items-center justify-center rounded-full bg-[#1db954] text-black opacity-0 shadow-xl transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                  <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              </div>
              <p className="truncate text-sm font-bold">{t.name}</p>
              <p className="mt-1 line-clamp-2 text-xs text-[#b3b3b3]">
                {t.description ?? `${t.scenes.length} scenes · ${t.style}`}
              </p>
            </button>
          ))}
        </div>
      </section>

      <p className="px-4 pt-6 text-[11px] text-[#6a6a6a] md:px-8">
        Pacing and structure studied from public launch films. Independent, not affiliated with or endorsed by Apple.
      </p>
    </div>
  );
}
