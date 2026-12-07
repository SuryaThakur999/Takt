// Recipes choose an engine regime, a style and variant axes. Nothing here claims an Apple easing was measured.
import LIB from "../../data/recipe-library.json";
import SCHEMA from "../../data/recipe-schema.json";
import type { EditPlan, PlanStyle, RegimeId, Scene } from "../types";
import { ENDING_DUCK_DB } from "../render/soundevents";

export type Variant = {
  rhythm: 0.7 | 1 | 1.4;
  entrance: "keep" | "hard_word_cards" | "type_on_chars_4f" | "stacked_heavy" | "pop_1f";
  accent?: keyof typeof ACCENT_SETS;
  place?: "keep" | "center" | "lower_left" | "right" | "split_flank";
};
// Accent sets from the variant rules: 2-3 colours chosen up front, never hue-cycled. A brand colour the user set always wins.
export const ACCENT_SETS = {
  auto: null,
  amber: ["#F59A23", "#E8735A", "#F5C46B"],
  cool: ["#3EC6A7", "#7C8CFF", "#9BE7FF"],
  mono: ["#ffffff"],
} as const;
export interface RecipeInfo {
  id: string;
  name: string;
  kind: string;
  regime: RegimeId | null;
  style: PlanStyle;
  approx?: string;
  films: string[];
  cutsPerMin: number | null;
  avgShotS: number | null;
  duckDb: number | null;
  tracks: Record<string, number>;
  conf: { rhythm: string; easings: string; fonts: string; colours: string; audio: string };
  easingsMeasured: number;
  easingsTotal: number;
  conflicts: string[];
  status: string;
}
// Engine names confirmed against the repo (REGIMES keys are hyphenated): hero-reveal, word-volley, spec-slam, screen-bridge, build-teardown, home-story.
const MAP: Record<string, { regime: RegimeId; style: PlanStyle; approx?: string }> = {
  hero_reveal: { regime: "hero-reveal", style: "premium" },
  word_volley: { regime: "word-volley", style: "energetic" },
  spec_slam: { regime: "spec-slam", style: "energetic" },
  screen_story: { regime: "screen-bridge", style: "minimal" },
  build_teardown: { regime: "build-teardown", style: "minimal" },
  "ref-yoki-numbers-line-v0": {
    regime: "hero-reveal",
    style: "premium",
    approx:
      "Reference recipe. Scene timings were read from a 1 fps sheet (+-1 s), not frame-measured. Typed line and count-up numbers appear only when your brief has the words or numbers for them.",
  },
  narrative: { regime: "home-story", style: "minimal" },
  dense_music_led: {
    regime: "word-volley",
    style: "energetic",
    approx:
      "No dedicated engine regime exists for this recipe. It runs on the word-volley regime. Beat snapping to music is not part of it yet.",
  },
};

const ENTRANCES: string[] = (SCHEMA as any).properties?.type_system?.properties?.entrance?.enum ?? [];
const REQUIRED = [
  "recipe_id",
  "name",
  "version",
  "derived_from",
  "canvas",
  "palette",
  "type_system",
  "easings",
  "scene_templates",
  "transitions",
  "audio",
  "rhythm",
  "provenance",
];

// Import-time validation (schema v0.2 required fields and enums, plus the spec section 11 rejections).
export function validateRecipe(r: any): string[] {
  const e: string[] = [];
  for (const k of REQUIRED) if (r?.[k] === undefined) e.push(`missing ${k}`);
  if (r?.palette?.hue_cycling !== undefined && r.palette.hue_cycling !== false) e.push("hue animation is not allowed");
  const ent = r?.type_system?.entrance;
  if (ent !== undefined && !ENTRANCES.includes(ent)) e.push(`entrance "${ent}" is not in the schema`);
  for (const [n, c] of Object.entries<any>(r?.easings ?? {}))
    if (!["cubic_bezier", "spring", "linear", "step"].includes(c?.kind)) e.push(`easing ${n} has no valid kind`);
  for (const t of r?.transitions ?? []) {
    const k = String(t?.kind ?? "");
    if (/dissolve|crossfade/i.test(k) && !t.user_chosen) e.push("a dissolve the user did not choose");
    if (/black/i.test(k) && Number(t?.frames ?? 1) !== 1 && !(t.duration_s != null && t.duration_s <= 0.05))
      e.push("a black beat longer than 1 frame");
    if (
      /content_bridge/i.test(k) &&
      !(Number(r?.constraints?.content_bridge_requires_match_within_pct_frame_width) > 0)
    )
      e.push("a content bridge without a match check");
  }
  for (const c of r?.open_conflicts ?? []) if (c?.encoded !== false) e.push(`open conflict ${c?.id} is marked encoded`);
  for (const s of r?.scene_templates ?? [])
    if (!s?.id || !s?.role || !s?.slots || !s?.tracks) e.push(`scene template ${s?.id ?? "?"} is incomplete`);
  return e;
}

const all: any[] = (LIB as any).recipes ?? [];
export const REJECTED: { id: string; errors: string[] }[] = [];
export const RECIPES: RecipeInfo[] = [];
for (const r of all) {
  if (r.recipe_kind === "variant_rule") continue;
  const errs = validateRecipe(r);
  if (errs.length) {
    REJECTED.push({ id: r.recipe_id, errors: errs });
    continue;
  }
  const m = MAP[r.recipe_id];
  const ez = Object.values<any>(r.easings ?? {});
  const trk: Record<string, number> = {};
  for (const sc of r.scene_templates ?? [])
    for (const t of sc.tracks ?? []) trk[t.confidence ?? "unlabelled"] = (trk[t.confidence ?? "unlabelled"] ?? 0) + 1;
  RECIPES.push({
    id: r.recipe_id,
    name: r.recipe_id.startsWith("ref-yoki") ? "Typed hook and numbers" : r.name,
    kind: r.recipe_kind ?? "preset",
    regime: m?.regime ?? null,
    style: m?.style ?? "minimal",
    approx: m?.approx,
    films: (r.evidence_refs?.profiles ?? []).map((p: any) => `${p.film} ${p.name}`),
    cutsPerMin: r.rhythm?.cuts_per_min ?? null,
    avgShotS: r.rhythm?.avg_shot_s ?? null,
    duckDb: typeof r.audio?.ending_duck_db === "number" ? r.audio.ending_duck_db : null, // v0.3 carries a rule + range, no per-recipe number
    tracks: trk,
    conf: {
      rhythm: "Measured: shot counts and cut rate come from the study catalog and measured frame counts.",
      easings: "Interpretation, not measured. Kept as tunable named constants.",
      fonts: "Interpretation (Inter stack).",
      colours: "No per-element palette was measured.",
      audio: "Loudness measured. Never listened to.",
    },
    easingsMeasured: ez.filter((x: any) => x.measured === true).length,
    easingsTotal: ez.length,
    conflicts: (r.open_conflicts ?? []).map((c: any) => `${c.id}: ${c.summary}`),
    status: r.provenance?.status ?? "",
  });
}
export const IMPORTED = RECIPES.filter((r) => r.regime);
export const NOT_IMPORTED = RECIPES.filter((r) => !r.regime).map((r) => ({
  id: r.id,
  name: r.name,
  why: r.id.startsWith("quiet_close")
    ? "Module, not a style. The engine's own end card stays (its entrance is an open conflict, not encoded)."
    : "No engine mapping.",
}));
export const OPEN_CONFLICTS = Array.from(new Set(RECIPES.flatMap((r) => r.conflicts)));
export const VARIANT_AXES = (all.find((r) => r.recipe_id === "variant_rules_v1") as any)?.variants;
export const recipeById = (id: string) => RECIPES.find((r) => r.id === id);

export const isYoki = (r: RecipeInfo) => r.id.startsWith("ref-yoki");
// Yoki structure from the plan's own words: typed hook line, one count-up scene per number in the brief, then the plan's end card. Nothing invented.
export function toYoki(plan: EditPlan, brief: string): EditPlan {
  const stats = (
    brief.match(
      /\b\d[\d,]*(?:\.\d+)?(?:x|%)(?: off)?|\b\d[\d,]*\+?\s(?:customers|clients|users|members|reviews|orders|downloads|subscribers|euros|dollars)\b/gi,
    ) ?? []
  ).slice(0, 2);
  const cand = plan.scenes
    .filter((s) => s.kind === "wordCard" && s.words.join(" ").trim().length > 3)
    .map((s) => s.words.join(" "))
    .filter((t) => t.length <= 40);
  const nameScene = plan.scenes.find((s) => s.flags?.nameScene || s.kind === "endCard");
  const name = plan.name ?? "";
  const line = cand.sort((a, b) => b.length - a.length)[0] ?? (name.length > 3 ? name : "");
  const mk = (words: string[], duration: number, yoki: "type" | "number", accent: string): Scene => ({
    id: "y" + Math.random().toString(36).slice(2, 8),
    kind: "wordCard",
    assetIds: [],
    duration,
    words,
    transitionIn: "hardCut",
    accent,
    intent:
      yoki === "type"
        ? "Typed line with a block cursor, push-in, then dim to one word (ref-yoki hook)"
        : "Number counts up after a chip flies into the bar (ref-yoki hero number)",
    flags: { yoki },
  });
  const out: Scene[] = [];
  if (line) out.push(mk(line.split(" "), 4, "type", "#F5C46B"));
  const media = plan.scenes.filter((s) => s.assetIds.length && s.kind !== "endCard").slice(0, 2);
  out.push(...media);
  stats.forEach((st) =>
    out.push(
      mk(
        [name || "", st.toLowerCase()].filter(Boolean).length === 2 ? [name, st.toLowerCase()] : [st.toLowerCase()],
        3.8,
        "number",
        "#F59A23",
      ),
    ),
  );
  const end = plan.scenes.filter((s) => s.kind === "endCard").slice(-1);
  void nameScene;
  if (out.length === 0) return plan;
  // price, date and feature sentences the recipe has no special scene for come after the typed line as whole cards (up to 3, none repeated).
  const nrm0 = (x: string) =>
    x
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const have0 = " " + nrm0([...out, ...end].map((x) => `${x.words.join(" ")} ${x.caption ?? ""}`).join(" ")) + " ";
  const skip0 = new Set([
    ...nrm0(name).split(" "),
    ..."say hello hi to introducing meet presenting announcing launching unveiling welcome".split(" "),
  ]);
  const extra = brief
    .split(/(?<=[.!?])\s+|\n+/)
    .map((x) =>
      x
        .trim()
        .replace(/[.!?]+$/, "")
        .trim(),
    )
    .filter(
      (x) =>
        x.length > 2 &&
        !have0.includes(" " + nrm0(x) + " ") &&
        nrm0(x)
          .split(" ")
          .some((w) => w && !skip0.has(w)),
    )
    .slice(0, 3);
  const cards = extra.map((x) => mk([x], 2.2, "type", "#ffffff"));
  cards.forEach((c) => {
    c.flags = { ...(c.flags ?? {}), yoki: undefined };
  });
  out.splice(line ? 1 : 0, 0, ...cards);
  const scenes = [...out, ...end];
  // whatever this recipe does not carry (a price or date line, a feature sentence) is listed verbatim, never silently lost.
  const nrm = (x: string) =>
    x
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const film = " " + nrm(scenes.map((x) => `${x.words.join(" ")} ${x.caption ?? ""}`).join(" ")) + " ";
  const skip = new Set([
    ...nrm(name).split(" "),
    ..."say hello hi to introducing meet presenting announcing launching unveiling welcome".split(" "),
  ]);
  const lost = brief
    .split(/(?<=[.!?])\s+|\n+/)
    .map((x) =>
      x
        .trim()
        .replace(/[.!?]+$/, "")
        .trim(),
    )
    .filter(
      (x) =>
        x.length > 2 &&
        !film.includes(" " + nrm(x) + " ") &&
        nrm(x)
          .split(" ")
          .some((w) => w && !skip.has(w)),
    )
    .slice(0, 5);
  const base = (plan.heard?.line ?? "")
    .split(". I did not plan scenes for:")[0]
    .split("I did not plan scenes for:")[0]
    .replace(/\.\s*$/, "");
  const heard = !plan.heard
    ? plan.heard
    : {
        ...plan.heard,
        line: lost.length ? `${base}${base ? ". " : ""}I did not plan scenes for: ${lost.join(", ")}` : base,
      };
  return { ...plan, heard, scenes, totalDuration: Math.round(scenes.reduce((a, s) => a + s.duration, 0) * 10) / 10 };
}

// Regime mixing (variant_rules_v1 regime_mix): hook block from one preset, 1-2 proof blocks from other presets, the hook preset's quiet end card.
// Rules kept: black beat only when the scene's own preset is fast (word-volley, dense montage) and it stays 1 frame; no dissolves (fadeBlack becomes a cut);
// no content bridge or morph across a block seam (no match check is possible there); no adjacent identical text; hold caps untouched.
const FAST = new Set(["word_volley", "dense_music_led"]);
export function mixPlans(plans: EditPlan[], recs: RecipeInfo[]): EditPlan {
  const textOf = (s: Scene) => `${s.words.join(" ")}|${s.caption ?? ""}`.trim().toLowerCase();
  const body = (pl: EditPlan) => pl.scenes.filter((s) => s.kind !== "endCard");
  const out: { s: Scene; from: number; seam: boolean }[] = [];
  body(plans[0])
    .slice(0, 2)
    .forEach((s, i) => out.push({ s, from: 0, seam: i === 0 }));
  const nProof = plans.length - 1;
  for (let k = 1; k < plans.length; k++)
    body(plans[k])
      .slice(1, nProof === 1 ? 4 : 3)
      .forEach((s, i) => out.push({ s, from: k, seam: i === 0 }));
  const kept: Scene[] = [];
  out.forEach(({ s, from, seam }) => {
    if (kept.length && s.words.join("").trim() !== "" && textOf(kept[kept.length - 1]) === textOf(s)) return;
    let t = s.transitionIn;
    if (t === "fadeBlack") t = "hardCut";
    if (t === "blackBeat" && !FAST.has(recs[from].id)) t = "hardCut";
    if (seam && (t === "morph" || t === "morphZoom" || t === "matchCut")) t = "hardCut";
    kept.push({ ...s, id: "m" + Math.random().toString(36).slice(2, 8), transitionIn: t });
  });
  const end = plans[0].scenes.filter((s) => s.kind === "endCard").slice(-1);
  const scenes = [...kept, ...end];
  const label = recs.map((r) => r.name).join(" + ");
  return {
    ...plans[0],
    scenes,
    totalDuration: Math.round(scenes.reduce((a, s) => a + s.duration, 0) * 10) / 10,
    regime: plans[0].regime,
    rationale: [
      ...plans[0].rationale,
      `Mixed recipes: hook from ${recs[0].name}, proof from ${recs
        .slice(1)
        .map((r) => r.name)
        .join(" and ")}, quiet end card from ${recs[0].name}.`,
    ],
    advanced: [
      ...(plans[0].advanced ?? []),
      `Regime mix ${label}. Black beats kept only inside fast presets; no dissolves; no bridge across block seams (no match check possible there).`,
    ],
  };
}
export const mixLabel = (recs: RecipeInfo[]) => recs.map((r) => r.name).join(" + ");

const capOf = (sc: { kind: string; words: string[]; caption?: string; assetIds: string[] }) =>
  sc.kind === "endCard"
    ? 4.5
    : !sc.words.join("").trim() && !(sc.caption ?? "").trim() && !sc.assetIds.length
      ? 3
      : sc.kind === "wordCard" || sc.kind === "buildTeardown"
        ? 4
        : 5;

// Variant axes that the engine can carry today: rhythm scale (hold caps and the 2-shot floor kept) and the word-card entrance.
export function applyVariant(plan0: EditPlan, rec: RecipeInfo, v: Variant, brief = ""): EditPlan {
  const plan = isYoki(rec) ? toYoki(plan0, brief) : plan0;
  let scenes = plan.scenes.map((s) => ({ ...s, flags: { ...(s.flags ?? {}) } }));
  if (v.rhythm !== 1)
    scenes = scenes.map((s) =>
      s.kind === "endCard"
        ? s
        : { ...s, duration: Math.round(Math.min(Math.max(s.duration * v.rhythm, 0.6), capOf(s)) * 10) / 10 },
    );
  const stackIt =
    v.entrance === "stacked_heavy" ||
    (v.entrance === "keep" && (rec.id === "spec_slam" || rec.id === "build_teardown"));
  if (stackIt)
    scenes = scenes.map((s) =>
      s.kind === "wordCard" &&
      !s.flags?.monospace &&
      !s.flags?.qualifier &&
      !s.flags?.yoki &&
      !s.flags?.eraseGag &&
      !s.flags?.wordPerform &&
      !s.flags?.cardTheme &&
      !s.flags?.nameLabel
        ? { ...s, flags: { ...s.flags, stack: true, gradientText: false } }
        : s,
    );
  if (v.entrance === "hard_word_cards" || v.entrance === "type_on_chars_4f")
    scenes = scenes.map((s) =>
      s.kind === "wordCard" && !s.flags?.eraseGag && !s.flags?.yoki && !s.flags?.stack
        ? { ...s, flags: { ...s.flags, typeOn: v.entrance === "type_on_chars_4f" } }
        : s,
    );
  // pop_1f: hero_reveal's measured title behavior (film 1): the caption title pops on in one frame, then drifts up in scale.
  if (v.entrance === "pop_1f" || (v.entrance === "keep" && rec.id === "hero_reveal"))
    scenes = scenes.map((s) => (s.caption ? { ...s, flags: { ...s.flags, popCaption: true } } : s));
  const set = v.accent && v.accent !== "auto" && !plan.brandColor ? ACCENT_SETS[v.accent] : null;
  if (v.accent && v.accent !== "auto" && !plan.brandColor)
    scenes = scenes.map((s) => (s.flags?.gradientText ? { ...s, flags: { ...s.flags, gradientText: false } } : s));
  // White only means white type on black: a near-white card would invert the film, so the light close is stripped under mono.
  if (v.accent === "mono")
    scenes = scenes.map((s) => {
      if (!s.flags?.cardTheme) return s;
      const f = { ...s.flags };
      delete f.cardTheme;
      return { ...s, flags: f };
    });
  if (set) {
    let i = 0;
    scenes = scenes.map((s) =>
      s.accent.toLowerCase() === "#ffffff" || s.kind === "endCard" || s.flags?.yoki === "type"
        ? s
        : { ...s, accent: set[i++ % set.length] },
    );
  }
  if (v.place && v.place !== "keep") {
    let k = 0;
    scenes = scenes.map((s) =>
      s.caption
        ? {
            ...s,
            flags: {
              ...s.flags,
              capPos:
                v.place === "split_flank"
                  ? k++ % 2
                    ? "right"
                    : "lower_left"
                  : (v.place as "center" | "right" | "lower_left"),
            },
          }
        : s,
    );
  }
  const total = Math.round(scenes.reduce((a, s) => a + s.duration, 0) * 10) / 10;
  const note = `Recipe "${rec.name}" from the Apple film study (${rec.films.join(", ")}). ${rec.cutsPerMin != null ? `Study cut rate ${rec.cutsPerMin} per minute (measured from the catalog). ` : ""}Easings, fonts and colours are interpretation, not measured.${rec.approx ? " " + rec.approx : ""} Rhythm x${v.rhythm}${set ? ", accent set " + v.accent : ""}${v.place && v.place !== "keep" ? ", captions " + v.place.replace(/_/g, " ") : ""}${v.entrance !== "keep" ? `, entrance ${v.entrance.replace(/_/g, " ")}` : ""}.`;
  return {
    ...plan,
    scenes,
    totalDuration: total,
    soundDuckDb: rec.duckDb ?? ENDING_DUCK_DB,
    rationale: [...plan.rationale.filter((r) => !r.startsWith('Recipe "')), note],
    advanced: [
      ...(plan.advanced ?? []),
      `Recipe ${rec.id} (library v${(LIB as any).library_version}). Confidence: rhythm measured; easings ${rec.easingsMeasured} of ${rec.easingsTotal} measured; per-track labels ${
        Object.entries(rec.tracks)
          .map(([k, n]) => `${k.replace(/_/g, " ")} ${n}`)
          .join(", ") || "none"
      }. ${rec.conflicts.length ? "Open conflicts not encoded: " + rec.conflicts.map((c) => c.split(":")[0]).join(", ") + "." : "No open conflicts."} Evidence rows stay offline in the corpus file; the app does not ship them.`,
    ],
    recipe: { id: rec.id, rhythm: v.rhythm, entrance: v.entrance },
  };
}
