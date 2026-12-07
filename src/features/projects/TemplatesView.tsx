import { builtInTemplates, loadTemplates } from "../../stores/store";
import type { EditPlan, Template } from "../../lib/types";
import { useState } from "react";
import Thumb from "../../components/Thumb";
import { IMPORTED } from "../../lib/plan/recipes";
import { SearchBox } from "./ProjectsView";

interface Props {
  onUseTemplate: (templateId: string) => void;
  onUseRecipe?: (recipeId: string) => void;
}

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

export default function TemplatesView({ onUseTemplate, onUseRecipe }: Props) {
  const [q, setQ] = useState("");
  const hit = (t: Template & { description?: string }) =>
    `${t.name} ${t.description ?? ""} ${t.style}`.toLowerCase().includes(q.trim().toLowerCase());
  const builtins = (builtInTemplates() as (Template & { description?: string })[]).filter(hit);
  const mine = loadTemplates().filter(hit);

  const Card = ({ t, sub }: { t: Template; sub: string }) => (
    <button onClick={() => onUseTemplate(t.id)} className="card-lift group rounded-lg bg-[#181818] p-4 text-left">
      <div className="relative mb-4 overflow-hidden rounded-md shadow-lg">
        <Thumb art live plan={templatePlan(t)} width={480} height={270} className="aspect-video w-full" />
        <span className="absolute bottom-2 right-2 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-[#1db954] text-black opacity-0 shadow-xl transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
          <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </div>
      <p className="truncate text-sm font-bold" title={t.name}>
        {t.name}
      </p>
      <p className="mt-1 line-clamp-2 text-xs text-[#b3b3b3]">{sub}</p>
    </button>
  );

  return (
    <div className="px-4 pb-8 pt-20 md:px-8">
      <h1 className="text-3xl font-black tracking-tight">Video styles</h1>
      <p className="mt-2 text-sm text-[#b3b3b3]">
        Pick a look to start from, or save any edit you like as your own style. Each one is a ready-made storyboard you
        can change.
      </p>

      <SearchBox value={q} onChange={setQ} label="Search styles" />
      {q.trim() && builtins.length + mine.length === 0 && (
        <p className="mt-6 text-sm text-[#b3b3b3]">No style matches "{q}".</p>
      )}
      {IMPORTED.filter((r) =>
        `${r.name} ${r.films.join(" ")} apple recipe`.toLowerCase().includes(q.trim().toLowerCase()),
      ).length > 0 && (
        <section data-testid="recipe-shelf">
          <h2 className="mb-1 mt-8 text-xl font-black">Apple-film recipes</h2>
          <p className="mb-4 text-xs text-[#8a8a8a]">
            Structures studied from Apple product films. Cut rates are measured from the study. Easings and fonts are
            interpretation.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {IMPORTED.filter((r) =>
              `${r.name} ${r.films.join(" ")} apple recipe`.toLowerCase().includes(q.trim().toLowerCase()),
            ).map((r) => (
              <button
                key={r.id}
                onClick={() => onUseRecipe?.(r.id)}
                className="flex flex-col items-start justify-start rounded-xl bg-[#181818] p-4 text-left text-white transition hover:bg-[#282828]"
              >
                <div className="text-base font-black text-white">{r.name}</div>
                <div className="mt-1 text-xs text-[#b3b3b3]">
                  {r.films.length ? `From ${r.films.join(", ")}` : "From a reference film"}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                  {r.cutsPerMin != null && (
                    <span className="rounded-full bg-[#1db954]/20 px-2 py-0.5 text-[#1db954]">
                      {r.cutsPerMin} cuts/min · measured
                    </span>
                  )}
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[#b3b3b3]">easings: interpretation</span>
                  {r.approx && (
                    <span className="rounded-full bg-amber-300/20 px-2 py-0.5 text-amber-300">approximate</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
      <h2 className="mb-4 mt-8 text-xl font-black">Built-in styles</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {builtins.map((t) => (
          <Card key={t.id} t={t} sub={t.description ?? `${t.scenes.length} scenes · ${t.style}`} />
        ))}
      </div>

      <h2 className="mb-4 mt-10 text-xl font-black">Your styles</h2>
      {mine.length === 0 ? (
        <p className="rounded-lg bg-[#181818] p-6 text-sm text-[#6a6a6a]">
          Nothing saved yet. Plan a film you like, then choose "Save as style" on the plan screen.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((t) => (
            <Card key={t.id} t={t} sub={`${t.scenes.length} scenes · ${t.style}`} />
          ))}
        </div>
      )}
      <p className="mt-10 text-[11px] text-[#6a6a6a]">
        Pacing and structure studied from public launch films. Independent, not affiliated with or endorsed by Apple.
      </p>
    </div>
  );
}
