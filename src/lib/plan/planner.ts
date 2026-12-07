import type { Aspect, EditPlan, MediaAsset, PlanStyle, RegimeId, Scene, SceneFlags, TransitionKind } from "../types";
import { RHYTHM, ACCENTS } from "../render/dna";

// Local rule-based planning agent. $0, no paid API: parses the plain-words brief,
// reads the media set, and produces a storyboard. Every regime below is one of the
// 13 video types the two Apple studies support; each cites its findings.

import {
  makeHeard,
  parseDurationFrom,
  properWord,
  titleCase,
  understand,
  TONE_WORDS,
  type Understanding,
} from "./brief";
import { deAI, NEED, plainify } from "./script";

export const parseDuration = parseDurationFrom;
export { understand };

// Project name: only a business name the user gave (capitalized, or after for/called/named).
// No guess from lowercase words; callers fall back to "Untitled project".
export function briefTitle(brief: string): string {
  const u = understand(brief);
  return u.brand ? u.brand.replace(/['\u2019]s$/i, "") : "";
}

export function detectStyle(brief: string): PlanStyle {
  return understand(brief).style;
}

// Regime detection: the brief's own nouns carry the most weight, then explicit mood words.
export function detectRegime(brief: string, style: PlanStyle, u: Understanding = understand(brief)): RegimeId {
  const score = new Map<RegimeId, number>();
  for (const h of u.nounHits) score.set(h.regime, (score.get(h.regime) ?? 0) + h.weight);
  for (const [r, sc] of score) if (REGIMES[r].style === style) score.set(r, sc + 1); // tie-break toward the requested mood
  let best: RegimeId | null = null;
  let bestScore = 0;
  for (const [r, sc] of score)
    if (sc > bestScore) {
      best = r;
      bestScore = sc;
    }
  // A mood the user named beats a topic keyword: "calm and premium" never becomes a fast promo.
  if (best && u.styleHit && REGIMES[best].style !== style) {
    let alt: RegimeId | null = null;
    let altScore = 0;
    for (const [r, sc] of score)
      if (REGIMES[r].style === style && sc > altScore) {
        alt = r;
        altScore = sc;
      }
    best = alt ?? (style === "energetic" ? "word-volley" : style === "premium" ? "hero-reveal" : "home-story");
  }
  if (best) return best;
  return style === "energetic" ? "word-volley" : style === "premium" ? "hero-reveal" : "home-story";
}

export const REGIME_CYCLE: RegimeId[] = [
  "word-volley",
  "hero-reveal",
  "home-story",
  "spec-slam",
  "world-morph",
  "teardown-bookend",
  "levitation",
  "one-take",
  "posture-chain",
  "screen-bridge",
  "playful-reveal",
  "build-teardown",
  "before-after",
];

// The catalog: every type names the film grammar and the findings that support it.
export const REGIMES: Record<RegimeId, { name: string; style: PlanStyle; cite: string; blurb: string }> = {
  "hero-reveal": {
    name: "Slow product reveal",
    style: "premium",
    cite: "Long steady shots, one gentle match cut and slow blends between scenes, so the product gets room to breathe.",
    blurb: "Long, steady shots with gentle matching cuts. Good for launches and hero products.",
  },
  "screen-bridge": {
    name: "App walkthrough",
    style: "minimal",
    cite: "Full-frame footage hands off to the same footage inside a screen, matched in position, so the picture seems to travel into the device.",
    blurb: "Zooms from the real world into a screen and back. Good for apps, sites and software.",
  },
  "build-teardown": {
    name: "Big statement",
    style: "minimal",
    cite: "One bold line built word by word, then taken apart in reverse order on a near-white field.",
    blurb: "One bold line built word by word, then taken apart. Good for taglines.",
  },
  "playful-reveal": {
    name: "Playful surprise",
    style: "energetic",
    cite: "Tilted shots, quick bursts, then a match cut into the final reveal, with a title that types on and gets wiped away.",
    blurb: "Tilted shots, quick bursts and a reveal at the end. Good for kids, games and fun products.",
  },
  "word-volley": {
    name: "Fast punchy promo",
    style: "energetic",
    cite: "About half-second word cards, one word each, between quick clips, with a one-frame black beat at chapter turns. About two thirds of cuts can land on the music.",
    blurb: "Short word cards between quick clips. Good for sales, drops and promos.",
  },
  "world-morph": {
    name: "Dreamy journey",
    style: "premium",
    cite: "Slow scenes of about three seconds that melt into each other, with one push into a screen.",
    blurb: "Slow scenes that melt into each other. Good for travel and stories.",
  },
  "spec-slam": {
    name: "Numbers and proof",
    style: "energetic",
    cite: "Giant numbers over small qualifiers, built in one or two frames, with a single flash on the product name and monospace data cards on black.",
    blurb: "Big numbers over small explanations. Good for stats, speed and results.",
  },
  "teardown-bookend": {
    name: "Inside-out showcase",
    style: "energetic",
    cite: "Opens on the inside, speeds through the scenes, and ends with everything back together, with a callback to the opening.",
    blurb: "Opens on the inside, speeds through scenes, closes with everything back together.",
  },
  levitation: {
    name: "Light and floating",
    style: "premium",
    cite: "Quiet shots with a few sharp punch-in zooms, sparse type and a gentle 8% glow on the end card.",
    blurb: "Quiet shots with a few sharp zooms and a gentle glow at the end. Good for thin or light things.",
  },
  "home-story": {
    name: "Day-in-the-life story",
    style: "minimal",
    cite: "Captions sit inside the shot, story-time clocks (7:03 onward) mark the day, and there is at most one soft fade.",
    blurb: "Captioned moments from a day, one soft fade. Good for shops, cafes, homes and local business.",
  },
  "one-take": {
    name: "One smooth take",
    style: "premium",
    cite: "Almost no cuts: scenes flow into each other through blurred swaps, with one dim contrast beat and a typed-on title.",
    blurb: "Almost no cuts, scenes flow into each other. Good for premium demos.",
  },
  "posture-chain": {
    name: "Change and transform",
    style: "minimal",
    cite: "One object changing shape, with a day-to-night moment, 9:41 clock locks and a wipe-in end card.",
    blurb: "One object changing shape or state, with a day-to-night moment. Good for things that fold or adapt.",
  },
  "before-after": {
    name: "Before and after",
    style: "minimal",
    cite: "A short comparison: a hidden swap behind a blur, then a punch-in zoom on the result.",
    blurb: "A short comparison with a hidden swap and a zoom on the result.",
  },
};

// ---------- scene builders ----------
const uid = () => Math.random().toString(36).slice(2, 10);
const pick = <T>(arr: readonly T[], i: number): T => arr[i % arr.length];

interface Ctx {
  src: string; // the description exactly as typed
  u: Understanding;
  brand: string | null;
  features: string[];
  cta: string | null;
  endTitle: string;
  templateMode: boolean;
  content: string[];
  stats: string[];
  visual: MediaAsset[];
  title: string;
  name: string | null;
  stat: string | null;
  rationale: string[];
}

// Caption lines: the user's own features first, each used once. Beyond that the
// caption stays empty (the user can type one) - a repeated caption looks broken.
// Without any features, varied neutral prompts the user can edit.
function claim(ctx: Ctx, i: number): string | null {
  if (ctx.features.length) return i < ctx.features.length ? ctx.features[i] : null;
  return null; // no filler captions: an empty caption is greyed out in the Editor
}

function techFor(sc: Scene): string {
  const f = sc.flags ?? {};
  const bits: string[] = [];
  const base: Record<string, string> = {
    wordCard: "Type card on a plain field.",
    captionFeature: "Your clip with a short caption in the shot.",
    heroReveal: "A held shot with a slow drift toward the subject.",
    buildTeardown: "Words build one by one, then come apart in reverse order.",
    endCard: "Quiet end card that holds to the last frame.",
  };
  bits.push(base[sc.kind] ?? "Scene.");
  if (f.typeOn) bits.push("Letters type on one by one.");
  if (f.eraseGag) bits.push("The title is wiped away right to left at the end.");
  if (f.deviceFrame && f.uiOnBlack) bits.push("The screen sits on black with a border in the film's accent color.");
  else if (f.deviceFrame) bits.push("The clip sits inside a screen frame.");
  if (f.wordPerform) bits.push("The word acts out its meaning.");
  if (f.flashAt != null) bits.push("One-frame flash on the key moment.");
  if (f.dayNight) bits.push("Light moves from day to night.");
  if (f.dim) bits.push("Dim contrast beat.");
  if (f.monospace) bits.push("Code-style type.");
  if (f.qualifier) bits.push("A small qualifier sits next to the big number.");
  if (f.clock) bits.push("A clock sets the time of day.");
  if (f.pulse) bits.push("A gentle glow pulses on the end card.");
  const tr: Record<string, string> = {
    blackBeat: "Enters on a one-frame black beat.",
    blurSwap: "Hides the change in a quick blur.",
    morph: "Melts in from the shot before.",
    morphZoom: "Pushes in from the shot before.",
    matchCut: "Cuts on a matching shape.",
    dissolve: "Fades in softly.",
  };
  if (tr[sc.transitionIn]) bits.push(tr[sc.transitionIn]);
  return bits.join(" ");
}
function wordScene(
  words: string[],
  duration: number,
  transitionIn: TransitionKind,
  accent: string,
  intent: string,
  flags?: SceneFlags,
): Scene {
  return { id: uid(), kind: "wordCard", assetIds: [], duration, words, transitionIn, accent, intent, flags };
}
function mediaScene(
  ctx: Ctx,
  i: number,
  duration: number,
  kind: Scene["kind"],
  transitionIn: TransitionKind,
  intent: string,
  flags?: SceneFlags,
  caption?: string | null,
): Scene {
  const asset = ctx.visual.length ? ctx.visual[i % ctx.visual.length] : null;
  return {
    id: uid(),
    kind,
    assetIds: asset ? [asset.id] : [],
    duration,
    words: [],
    caption: caption ?? (kind === "captionFeature" ? (claim(ctx, i) ?? undefined) : undefined),
    transitionIn,
    accent: pick(ACCENTS, i).value,
    intent,
    flags,
  };
}
function endCard(ctx: Ctx, duration: number, intent: string, flags?: SceneFlags): Scene {
  return {
    id: uid(),
    kind: "endCard",
    assetIds: [],
    duration,
    words: [ctx.endTitle],
    caption: ctx.cta ?? undefined,
    transitionIn: "hardCut",
    accent: "#ffffff",
    intent,
    flags,
  };
}
// Directing/filler words never become card text: "fast cuts" is an instruction,
// not a headline. Cards carry nouns, brand tokens and the user's own claims.
const DIRECTING = new Set(
  "tone tones caption captions turn convert repurpose readable pacing ending key quote quotes hype words readable off fast slow cut cuts small big and the with of for to a an in on my our your their this that new numbers proof music background transition transitions text title titles caption captions overlay zoom fade fades voiceover clip clips footage shot shots scene scenes style smooth edit make show shows end ends start like want need please just really very things something stuff more most some get go goes seconds sec secs minute minutes".split(
    " ",
  ),
);
const JUNK = new Set(
  "brand business company products product where when then than that this these those we have has had called named customers customer clients users members types type typing title titles erase erases erased on off up out in into over under about my your our their its it is are was were be been will would can could should just really very also still ever never always only some any each every both either more most much many such like while store shop weekend week today tonight tomorrow app apps video videos reel reels promo ad ads show shows showing numbers number counting".split(
    " ",
  ),
);
const notJunk = (w: string) => !JUNK.has(w.toLowerCase());
// Words that come from the user's description keep the case they were typed in.
function tc(ctx: Ctx, phrase: string): string {
  return phrase
    .split(" ")
    .map((w) => {
      const m = ctx.src.match(
        new RegExp(`(?<![\\p{L}0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}0-9])`, "iu"),
      );
      return m ? m[0] : w;
    })
    .join(" ");
}
// announcing cues ("Say hello to X", "Introducing X") are directions, never card text.
const CUE_WORDS = new Set(
  "say hello hi introducing meet presenting announcing launching unveiling welcome to".split(" "),
);
const isCue = (s: string) =>
  s
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((x) => CUE_WORDS.has(x));
// the brief's own sentences, whole and verbatim, for feature cards (never cut to fragments). Brand and cue-only sentences are not features.
function wholeLines(ctx: Ctx): string[] {
  if (!ctx.brand) return []; // without a recognised name only the user's feature lines are used (old behaviour)
  const vBrand = new Set((ctx.brand ?? "").toLowerCase().split(/[ -]+/));
  return verbatimLines(ctx).filter(
    (l) =>
      l !== ctx.brand &&
      !l
        .toLowerCase()
        .split(/\s+/)
        .every((x) => CUE_WORDS.has(x) || vBrand.has(x)),
  );
}
// volley hook words: a hook word that is only a piece of a short brief sentence is left to that sentence's whole feature card.
function hookVolley(ctx: Ctx): string[] {
  const short = wholeLines(ctx)
    .filter((l) => l.split(/\s+/).length <= 6)
    .map((l) =>
      l
        .toLowerCase()
        .split(/\s+/)
        .map((w) => w.replace(/[^\p{L}\p{N}-]/gu, "")),
    );
  return hookSeq(ctx).filter(
    (w) =>
      (ctx.brand && w === ctx.brand) ||
      !short.some((ws) =>
        ws.length > 1 || ws.length === 1
          ? w
              .toLowerCase()
              .split(/\s+/)
              .every((x) => ws.includes(x))
          : false,
      ),
  );
}
function hookSeq(ctx: Ctx, fromDescription = false): string[] {
  // Template names are curated words: use them whole (minus pure joiners), never
  // through the directing-word filter that strips real briefs.
  if (ctx.templateMode) {
    return ctx.endTitle
      .split(/\s+/)
      .filter((w) => !["and", "the", "of", "for", "with", "a", "an"].includes(w.toLowerCase()))
      .map(properWord);
  }
  // A multi-word business name stays on one card; its words are not repeated as separate cards.
  const brandWords = new Set((ctx.brand ?? "").toLowerCase().split(/[ -]+/));
  const STOPW = new Set(
    "by for from of with and the a an to in on at as or our my your their his her its this that these those is are be it we you i us me so but not no".split(
      " ",
    ),
  );
  const subs = (x: string) => x.split("-");
  // Without a recognised name, nothing in the description is turned into a name card: only the user's own feature lines are used.
  const named = !!ctx.brand || fromDescription;
  const raw = [
    ...(ctx.brand ? [ctx.brand] : []),
    ...(named ? ctx.content : []),
    ...ctx.features.map((f) => f.split(" ").filter(notJunk).slice(0, 3).join(" ")).filter(Boolean),
    ...(named && ctx.u.subject ? [ctx.u.subject.split(/[ -]+/).filter(notJunk).join(" ")].filter(Boolean) : []),
  ];
  const seen = new Set<string>();
  const seenWords = new Set<string>();
  const out: string[] = [];
  for (const w of raw) {
    const k = w.toLowerCase();
    if (k.includes(" ") && !(ctx.brand && w === ctx.brand)) {
      const parts = k.split(" ").filter((x) => x.length > 1 && !DIRECTING.has(x) && !JUNK.has(x) && !STOPW.has(x));
      if (!parts.length || parts.every((x) => subs(x).every((y) => seenWords.has(y) || brandWords.has(y)))) continue;
      seen.add(k);
      parts.forEach((x) => subs(x).forEach((y) => seenWords.add(y)));
      out.push(tc(ctx, parts.join(" ")));
      continue;
    }
    subs(k).forEach((y) => seenWords.add(y));
    const isBrand = !!ctx.brand && w === ctx.brand;
    if (
      k.length < 2 ||
      seen.has(k) ||
      (!isBrand && STOPW.has(k)) ||
      DIRECTING.has(k) ||
      (!isBrand && JUNK.has(k)) ||
      (!isBrand && brandWords.has(k))
    )
      continue;
    seen.add(k);
    out.push(isBrand ? ctx.brand! : tc(ctx, w));
  }
  return out.filter((w) => (ctx.brand && w === ctx.brand) || !isCue(w));
}
// The brief's own sentences as card lines, verbatim: casing kept, connectors kept (the reference card keeps AN in
// AN AI POWERHOUSE). The brand leads. A sentence becomes a line only when at least half its words are content,
// so a directing sentence ("make it fast") never becomes a card.
const VW_STOP = new Set(
  "by for from of with and the a an to in on at as or our my your their his her its this that these those is are be it we you i us me so but not no".split(
    " ",
  ),
);
function verbatimLines(ctx: Ctx): string[] {
  const vBrand = new Set((ctx.brand ?? "").toLowerCase().split(/[ -]+/));
  const lines: string[] = [];
  if (ctx.brand) lines.push(ctx.brand);
  for (const sent of ctx.src.split(/[.!?\n]+/)) {
    const ws = sent
      .split(/\s+/)
      .map((w) => w.replace(/^[\s"'“”‘’(\[]+|[-\s"'“”‘’)\],:;]+$/gu, ""))
      .filter(Boolean);
    if (!ws.length) continue;
    const content = ws.filter((w) => {
      const x = w.toLowerCase();
      return (
        (x === "app" || x === "apps" || (!DIRECTING.has(x) && !JUNK.has(x))) &&
        !VW_STOP.has(x) &&
        !vBrand.has(x) &&
        !CUE_WORDS.has(x)
      );
    });
    const nonBrand = ws.filter((w) => !vBrand.has(w.toLowerCase())).length;
    const dirty = ws.some((w) => {
      const x = w.toLowerCase();
      return /^(?:\d+|reel|reels|video|videos|film|promo|ad|ads|clip|second|seconds|sec|short|need|needs|want|wants|make|create|post|story)$/.test(
        x,
      );
    });
    if (!content.length || (content.length * 2 < ws.length && (content.length * 2 < nonBrand || dirty))) continue; // the brand's own words do not count against a clean sentence
    const line = sent.trim().replace(/\s+/g, " "); // keep the user's inner punctuation (commas)
    if (lines.some((l) => l.toLowerCase() === line.toLowerCase())) continue;
    lines.push(line);
  }
  return lines;
}
const chunk = (words: string[], n: number) => {
  const out: string[][] = [];
  for (let i = 0; i < words.length; i += n) out.push(words.slice(i, i + n));
  return out;
};
function hookCards(ctx: Ctx, beat: number, volley: boolean, transitions: TransitionKind[], accent: string): Scene[] {
  const cards: string[][] = [];
  if (volley) {
    for (const w of hookVolley(ctx).slice(0, 5)) cards.push([w]);
  } else {
    const nameWords = ctx.templateMode ? ctx.endTitle.split(" ") : ctx.brand ? ctx.brand.split(" ") : [];
    if (nameWords.length) cards.push(nameWords.slice(0, 6));
    for (const f of ctx.features.slice(0, 2)) cards.push(f.split(" ").slice(0, 3));
    if (!cards.length) for (const c of chunk(hookSeq(ctx).slice(0, 4), 2)) cards.push(c);
  }
  // No name and nothing in the description to put on a card: no card. Takt never invents filler text.
  return cards
    .slice(0, 5)
    .map((card, i) =>
      wordScene(
        card,
        beat,
        i === 0 ? "hardCut" : pick(transitions, i),
        i === 0 ? "#ffffff" : accent,
        i === 0 ? "Hook: open on type, lands inside 5s (R-STR-01)" : "Hook beat: hard card advance",
      ),
    );
}
function buildTeardown(ctx: Ctx, beat: number, transitionIn: TransitionKind): Scene {
  const src = ctx.features[0]
    ? ctx.features[0].split(" ")
    : ctx.brand
      ? ctx.brand.split(" ")
      : hookSeq(ctx)[0]
        ? hookSeq(ctx)[0].split(" ")
        : [];
  const fromBrand = !ctx.features[0] && !!ctx.brand;
  // A business name is kept exactly as typed (joiners like "and" and "&" stay); only description words are filtered.
  const words = fromBrand
    ? src.slice(0, 4)
    : src
        .filter((w) => !DIRECTING.has(w.toLowerCase()))
        .slice(0, 4)
        .map((w) => tc(ctx, w));
  if (!words.length) words.push(...src.slice(0, 3).map((w) => tc(ctx, w)));
  if (ctx.stat && !words.some((w) => w.toLowerCase() === ctx.stat)) words.push(ctx.stat);
  return {
    id: uid(),
    kind: "buildTeardown",
    assetIds: [],
    duration: Math.max(words.length, 2) * beat * 2 + beat,
    words,
    transitionIn,
    accent: "#ffffff",
    intent: "Restatement: assembles word by word, deconstructs in exact reverse (R-TYP-02)",
  };
}

// Story-time clock for narrative regimes (CE-06): starts 7:03, advances with film time.
function storyTime(atSeconds: number): string {
  const m = 7 * 60 + 3 + Math.round(atSeconds / 4); // gentle progression, not wall clock
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

type Planner = (ctx: Ctx) => Scene[];

// ---------- the 13 regime planners ----------
const PLANNERS: Record<RegimeId, Planner> = {
  // T1 Mac mini: held takes, in-shot transformation, one anchor match cut, quiet close.
  "hero-reveal": (ctx) => {
    const r = RHYTHM.premium;
    const scenes: Scene[] = [...hookCards(ctx, r.wordCardBeat, false, ["morph", "blurSwap"], pick(ACCENTS, 2).value)];
    // with no footage the brief's own sentences become slow whole-line cards (up to 3) instead of vanishing.
    if (!ctx.visual.length)
      for (const l of wholeLines(ctx)
        .filter((x) => !scenes.some((sc) => sc.words.join(" ").toLowerCase() === x.toLowerCase()))
        .slice(0, 3))
        scenes.push(
          wordScene(
            [l],
            2.2,
            "blurSwap",
            pick(ACCENTS, 2).value,
            "Your own sentence, whole, held slowly (no footage yet)",
          ),
        );
    const n = Math.min(Math.max(ctx.visual.length, 2), 4);
    for (let i = 0; i < n; i++) {
      scenes.push(
        mediaScene(
          ctx,
          i,
          r.mediaShot,
          "heroReveal",
          i === n - 1 ? "matchCut" : pick(["morph", "blurSwap"], i),
          i === n - 1
            ? "Anchor match cut: shape/position carried across (mac-mini f857)"
            : "Proof: held take, in-shot transformation (R-RHY-02)",
        ),
      );
    }
    scenes.push(buildTeardown(ctx, r.wordCardBeat, "morph"));
    scenes.push(
      endCard(ctx, r.endCard, "Quiet Close: wipe-in wordmark, fine print, holds to last frame (R-END-01/02)"),
    );
    ctx.rationale.push(
      "Hero Reveal: held takes replace cutting (1 cut/37.9s regime); the single match cut lands the restatement.",
    );
    return scenes;
  },

  // T2 MacBook Air: fullscreen world -> device screen handoffs (+-20px match), window peel.
  "screen-bridge": (ctx) => {
    const r = RHYTHM.minimal;
    const scenes: Scene[] = [...hookCards(ctx, r.wordCardBeat, false, ["hardCut", "matchCut"], pick(ACCENTS, 4).value)];
    const n = Math.min(Math.max(ctx.visual.length, 2), 3);
    for (let i = 0; i < n; i++) {
      // world fullscreen, then the SAME asset inside a device frame: the content bridge.
      scenes.push(
        mediaScene(
          ctx,
          i,
          2.4,
          "captionFeature",
          "hardCut",
          "World fullscreen (content-bridge pre-state, R-UI-04)",
          undefined,
          claim(ctx, i),
        ),
      );
      // R-UI-02: a landscape image (a screenshot) reads as UI, so it sits isolated on black
      // with an accent-keyed border instead of a device bezel.
      const a = ctx.visual.length ? ctx.visual[i % ctx.visual.length] : null;
      const isUiShot = !!a && a.kind === "image" && a.width >= a.height * 1.4;
      scenes.push(
        mediaScene(
          ctx,
          i,
          2.4,
          "captionFeature",
          "morphZoom",
          isUiShot
            ? "UI isolated on black, border keyed to the film accent (R-UI-02)"
            : "Same content on the device screen (post-state, position matched)",
          { deviceFrame: true, uiOnBlack: isUiShot },
          claim(ctx, i + 2),
        ),
      );
    }
    scenes.push(buildTeardown(ctx, r.wordCardBeat, "matchCut"));
    scenes.push(endCard(ctx, r.endCard, "Quiet lockup settles over the last scene (MacBook Air close)"));
    ctx.rationale.push(
      "Screen Bridge: fullscreen/device handoffs keep identical content pre/post (R-UI-04, +-20px at 960x540); UI animation in-shot is never a cut (R-UI-05).",
    );
    return scenes;
  },

  // T3 AirPods: typographic demonstration + build/teardown, near-white restraint.
  "build-teardown": (ctx) => {
    const r = RHYTHM.minimal;
    const vlines = verbatimLines(ctx);
    const seq = vlines.length ? vlines : hookSeq(ctx);
    // Only words from the description go on these cards. With none, the type opens on footage instead of invented filler.
    const scenes: Scene[] = [];
    if (seq[0])
      scenes.push(
        wordScene(
          seq[0].split(" "),
          10 / 24 - 0.02,
          "hardCut",
          "#9a9a9a",
          "The name as a small plain label, held ~0.45 s (the reference name card, 0.43 s measured)",
          { nameLabel: true },
        ),
      );
    if (seq[1])
      scenes.push(
        wordScene(
          seq[1].split(" "),
          1.3,
          "hardCut",
          "#ffffff",
          "The keyword line builds whole, every word kept, holds ~1.3 s (scorer on 25t: bigstatement R05 ref hold is 1.29 s)",
          { gradientText: true },
        ),
      );
    // the keyword line gets reading time when it is a long sentence (never below the measured 1.3 s hold, 2.3 s at most).
    const kw = scenes.find((x) => x.flags?.gradientText);
    if (kw && kw.words.length > 4)
      kw.duration = Math.round(Math.max(1.3, Math.min(2.3, 0.7 + 0.3 * kw.words.length)) * 10) / 10;
    // with no footage, the next whole brief sentences become plain cards (up to 3) instead of being dropped.
    if (!ctx.visual.length)
      for (const l of seq.slice(2, 5))
        scenes.push(
          wordScene(
            [l],
            Math.round(Math.min(2.3, Math.max(1.6, 0.7 + 0.3 * l.split(/\s+/).length)) * 10) / 10,
            "hardCut",
            "#ffffff",
            "Your own sentence, whole (no footage yet)",
          ),
        );
    const n = Math.min(Math.max(ctx.visual.length, 2), 3);
    for (let i = 0; i < n; i++)
      scenes.push(
        mediaScene(
          ctx,
          i,
          2.6,
          "captionFeature",
          pick(["matchCut", "morph"], i),
          "Macro proof vignette (AirPods component reveals)",
        ),
      );
    scenes.push(buildTeardown(ctx, r.wordCardBeat, "matchCut"));
    scenes.push(endCard(ctx, r.endCard, "Restrained close on near-white (AirPods register)", { cardTheme: "light" }));
    ctx.rationale.push(
      "Build & Teardown: words demonstrate the feature (never speech); teardown reverses the exact build path (R-TYP-02).",
    );
    return scenes;
  },

  // T4 iPad Air: overlay arc, one rotated vignette, escalation -> it-was-on-the-display reveal.
  "playful-reveal": (ctx) => {
    const r = RHYTHM.energetic;
    const scenes: Scene[] = [...hookCards(ctx, r.wordCardBeat, false, ["hardCut", "matchCut"], pick(ACCENTS, 1).value)];
    // R-END-03: a playful title may be destroyed after its type-on (Neo hand-erasure gag).
    const gag = hookSeq(ctx, true).slice(0, 2); // a title gag may use the description words, kept as typed (it is not a name card)
    if (gag.length) {
      scenes.push(
        wordScene(
          gag,
          2.4,
          "hardCut",
          pick(ACCENTS, 3).value,
          "The title types on, then gets wiped away for a laugh (R-END-03)",
          { typeOn: true, eraseGag: true },
        ),
      );
    }
    const n = Math.min(Math.max(ctx.visual.length, 3), 4);
    for (let i = 0; i < n; i++) {
      const rotated = i === Math.floor(n / 2);
      scenes.push(
        mediaScene(
          ctx,
          i,
          2.2,
          "captionFeature",
          i ? "hardCut" : "hardCut",
          rotated
            ? "Rotated presentation: 180deg inside the 16:9 frame (R-TR-05)"
            : "Playful vignette with overlay (iPad Air arc)",
          rotated ? { rotate180: true } : undefined,
        ),
      );
    }
    // escalation reveal: same asset punches to full, then the next asset is the reveal.
    scenes.push(
      mediaScene(
        ctx,
        0,
        1.4,
        "captionFeature",
        "punchReframe",
        "Escalation punches in (objects fill the frame)",
        { punch: true },
        claim(ctx, 4),
      ),
    );
    scenes.push(
      mediaScene(
        ctx,
        1,
        2.2,
        "captionFeature",
        "matchCut",
        "Match-cut display reveal: it was on the screen (ipad-air f730)",
        undefined,
        claim(ctx, 5),
      ),
    );
    scenes.push(buildTeardown(ctx, r.wordCardBeat, "hardCut"));
    scenes.push(endCard(ctx, r.endCard, "Quiet close (R-END-01)"));
    ctx.rationale.push(
      "Playful Reveal: one rotated vignette motivates the device story (R-TR-05); the reveal is a match cut, never a dissolve.",
    );
    return scenes;
  },

  // T5 iPhone 17e: fast volley, word-perform beats, black beats at chapter turns.
  "word-volley": (ctx) => {
    const r = RHYTHM.energetic;
    const scenes: Scene[] = [
      ...hookCards(ctx, r.wordCardBeat, true, ["hardCut", "hardCut", "blurSwap"], pick(ACCENTS, 2).value),
    ];
    // word-perform beats: the word does what it means (17e LONG stretch / STORAGE pile / THOUSANDS fill).
    if (ctx.brand) {
      // feature beats use the brief's sentences whole (never cut to fragments). A sentence the hook cards already showed in full words is not repeated.
      const shown = new Set(hookVolley(ctx).slice(0, 5).join(" ").toLowerCase().split(/\s+/));
      const feat = wholeLines(ctx)
        .filter(
          (l) =>
            !l
              .toLowerCase()
              .split(/\s+/)
              .map((w) => w.replace(/[^\p{L}\p{N}-]/gu, ""))
              .filter((w) => w && !VW_STOP.has(w) && !DIRECTING.has(w) && !JUNK.has(w))
              .every((w) => shown.has(w)),
        )
        .slice(0, 4);
      const single = feat
        .filter((l) => !/\s/.test(l))
        .reduce<string | null>((a, w) => (w.length > (a?.length ?? 0) ? w : a), null);
      // The word performs its meaning only when it is a single whole word of the brief.
      if (single && feat.length > 1)
        scenes.push(
          wordScene([single], 1.4, "hardCut", "#ffffff", "The word performs its meaning: it stretches (17e LONG)", {
            wordPerform: "stretch",
          }),
        );
      const rest = feat.filter((l) => l !== (feat.length > 1 ? single : null));
      if (rest.length > 1)
        scenes.push(
          wordScene(
            rest.slice(0, 3),
            1.4,
            "hardCut",
            pick(ACCENTS, 5).value,
            "Words pile up like the claim (17e STORAGE)",
            { wordPerform: "pile" },
          ),
        );
      else if (rest.length === 1)
        scenes.push(
          wordScene([rest[0]], 1.4, "hardCut", pick(ACCENTS, 5).value, "A claim from the brief, kept whole", {}),
        );
    } else {
      const seqW = hookSeq(ctx).slice(5); // words the volley already showed are not repeated
      const longWord = seqW.reduce((a, w) => (w.length > (a?.length ?? 0) ? w : a), seqW[0] ?? "More");
      // A one-word brief already used that word on the hook card; repeating it looks broken.
      if (seqW.length > 1)
        scenes.push(
          wordScene([longWord], 1.4, "hardCut", "#ffffff", "The word performs its meaning: it stretches (17e LONG)", {
            wordPerform: "stretch",
          }),
        );
      const pile = seqW.slice(0, 3);
      if (pile.length > 1)
        scenes.push(
          wordScene(pile, 1.4, "hardCut", pick(ACCENTS, 5).value, "Words pile up like the claim (17e STORAGE)", {
            wordPerform: "pile",
          }),
        );
    }
    const n = Math.min(Math.max(ctx.visual.length, 2), 4);
    for (let i = 0; i < n; i++) {
      scenes.push(
        mediaScene(
          ctx,
          i,
          r.mediaShot,
          "captionFeature",
          i === Math.floor(n / 2) ? "blackBeat" : "hardCut",
          i === Math.floor(n / 2)
            ? "One-frame black beat, hard resume = cut (R-TR-06)"
            : "Fast montage beat (~0.9s shots)",
          undefined,
          claim(ctx, i),
        ),
      );
    }
    scenes.push(buildTeardown(ctx, r.wordCardBeat, "blackBeat"));
    scenes.push(endCard(ctx, r.endCard, "Static wordmark; the bed stops cold (17e close)"));
    ctx.rationale.push(
      "Word Volley: 0.584s cards, one word per card, black beats only at chapter turns; ~2/3 of cuts near onsets when a bed exists (R-AUD-02), never 100%.",
    );
    return scenes;
  },

  // T6 iPad mini: slow shots, worlds morph into each other, one dive-into-screen.
  "world-morph": (ctx) => {
    const r = RHYTHM.premium;
    const scenes: Scene[] = [...hookCards(ctx, r.wordCardBeat, false, ["morph"], pick(ACCENTS, 2).value)];
    const n = Math.min(Math.max(ctx.visual.length, 3), 5);
    for (let i = 0; i < n; i++) {
      const dive = i === Math.floor(n / 2);
      scenes.push(
        mediaScene(
          ctx,
          i,
          3.2,
          "captionFeature",
          dive ? "morphZoom" : "morph",
          dive
            ? "Push into the screen: the world fills the frame (R-UI-04)"
            : "Worlds morph into each other in place (R-TR-04, 10-20f)",
        ),
      );
    }
    scenes.push(buildTeardown(ctx, r.wordCardBeat, "morph"));
    scenes.push(endCard(ctx, r.endCard, "Soft storybook close (iPad mini)"));
    ctx.rationale.push(
      "World Morph: median shot ~3.2s, cuts are rare and eventful; morphs join the worlds (ipad-mini f516/811/1086/1340).",
    );
    return scenes;
  },

  // T7 Mac Studio: macro teaser, volley (max 2 words), code vignette, spec stack, hero flash.
  "spec-slam": (ctx) => {
    const r = RHYTHM.energetic;
    const scenes: Scene[] = [
      mediaScene(ctx, 0, 1.3, "heroReveal", "hardCut", "Macro teaser of the detail (Mac Studio hook)"),
    ];
    // Articles (a/an/the) ride their line at reduced size in the stack; other lead-in connectors
    // (with, up to, our) split into a rapid one-word card first (the WITH/AND/NOW pattern).
    const LEAD_SPLIT = new Set("with up to our for and now of in on at by from as or".split(" "));
    const vBrand = new Set((ctx.brand ?? "").toLowerCase().split(/[ -]+/));
    const volleyLines = verbatimLines(ctx);
    const cards: ({ card: string[]; hold?: number } | { build: string[] })[] = [];
    for (const line of volleyLines.slice(0, 6)) {
      const ws = line.split(" ");
      // A quantity lockup (UP TO 40-CORE GPU) is one continuous build, no cut: UP TO, then the number,
      const m = line.match(/^(up\s+to)\s+(\d+)\s*[-\u2013]?\s*(.+)$/i);
      if (m) {
        cards.push({ build: [m[1].toUpperCase(), m[2], m[3].toUpperCase()] });
        continue;
      }
      let lead = 0;
      while (lead < Math.min(2, ws.length - 1) && LEAD_SPLIT.has(ws[lead].toLowerCase())) lead++;
      // Lead-in connectors become their own one-word rapid cards (the reference runs WITH, AND, NOW as separate cards).
      if (lead) {
        for (const w of ws.slice(0, lead)) cards.push({ card: [w] });
        cards.push({ card: [ws.slice(lead).join(" ")] });
      } else cards.push({ card: [line] });
    }
    // ref WITH at 11.3-11.7 s, ~0.4 s, fading in in place; the corpus row [281,309) is NEURAL, not WITH).
    // The word is the brief's own; added only when a build lockup is followed by another card.
    const lastBuild = cards
      .map((c, i) => ("build" in c ? i : -1))
      .filter((i) => i >= 0)
      .pop();
    if (lastBuild !== undefined && lastBuild < cards.length - 1 && volleyLines.some((l) => /\bwith\b/i.test(l)))
      cards.splice(lastBuild + 1, 0, { card: ["with"], hold: 8 / 24 - 0.002 });
    const use = cards.length
      ? cards.slice(0, 9)
      : hookSeq(ctx).length
        ? hookSeq(ctx)
            .slice(0, 5)
            .map((w) => ({ card: [w] }))
        : ctx.name
          ? [{ card: [ctx.name] }]
          : [];
    use.forEach((item, i) => {
      if ("build" in item) {
        scenes.push(
          wordScene(
            item.build,
            32 / 24 - 0.002,
            "hardCut",
            i ? pick(ACCENTS, 0).value : "#ffffff",
            "Quantity lockup builds whole in one take, no cut: UP TO, then the number, then the rest (ref S13 lockup holds 1.293 s, measured)",
            { stack: true, buildLines: item.build },
          ),
        );
        return;
      }
      const card = item.card;
      const ws = card[0].split(" ");
      const hasContent = ws.some((w) => {
        const x = w.toLowerCase();
        return vBrand.has(x) || (!DIRECTING.has(x) && !JUNK.has(x) && !VW_STOP.has(x));
      });
      const rapid = !hasContent || (ws.length === 1 && !vBrand.has(ws[0].toLowerCase()));
      const isBrandCard = i === 0 && !!ctx.brand && card[0].toLowerCase() === ctx.brand.toLowerCase();
      // The name card is a small plain label held like the reference name card (~0.43 s measured); rapid one-word cards 0.3 s; stacks hold 1.25 s.
      const lastStack = i === use.length - 1;
      const holdOverride = "hold" in item ? item.hold : undefined;
      const dur = isBrandCard
        ? 10 / 24 - 0.02
        : (holdOverride ??
          (rapid
            ? 11 / 24 - 0.002
            : /^\d+-?\s?core/i.test(card[0]) && !/^up/i.test(card[0])
              ? 26 / 24 - 0.002
              : lastStack
                ? 28 / 24 - 0.002
                : 31 / 24 + 0.012));
      scenes.push(
        wordScene(
          card,
          dur,
          "hardCut",
          i ? pick(ACCENTS, 0).value : "#ffffff",
          isBrandCard
            ? "The name as a small plain label, ~0.45 s (the reference name card is a label, not a stack)"
            : rapid
              ? "Rapid one-word card (~0.3 s, the WITH/AND/NOW pattern, R-TYP-01)"
              : "Spec volley: the line stays whole and holds (~1.25 s); the stack sizes connectors down (R-TYP-01)",
          isBrandCard
            ? { nameLabel: true }
            : holdOverride
              ? { soloFade: true }
              : rapid && card.length === 1 && card[0].toLowerCase() === "with"
                ? { soloFade: true, soloR06: true }
                : undefined,
        ),
      );
    });
    // stylized code vignette on black, monospace, accent-keyed.
    const vig = ctx.features
      .slice(0, 3)
      .map((x) => x.split(" ")[0].toLowerCase())
      .filter(notJunk);
    if (vig.length)
      scenes.push(
        wordScene(
          vig,
          1.8,
          "hardCut",
          pick(ACCENTS, 2).value,
          "Stylized UI vignette on black, monospace (Mac Studio S18-S22)",
          { monospace: true },
        ),
      );
    // spec stack: giant numerals over small qualifiers, micro advances; qualifier inside the claim.
    const stats = ctx.stats; // no stat in the brief: no stat card (nothing invented)
    stats.forEach((s, i) => {
      scenes.push(
        wordScene(
          [ctx.name ?? "Now", s],
          i === 0 ? 1.6 : 1.2,
          "hardCut",
          "#ffffff",
          "Spec stack: numeral 3-6x the qualifiers (R-TYP-01)",
          { qualifier: "As stated in your brief" },
        ),
      );
    });
    scenes.push(
      mediaScene(
        ctx,
        1,
        1.5,
        "heroReveal",
        "hardCut",
        "Hero flash: one-frame material flash at the name (f79, R-TR-07)",
        { flashAt: 0.7, flashColor: pick(ACCENTS, 0).value },
      ),
    );
    scenes.push(endCard(ctx, r.endCard + 0.4, "Quiet logo + one legal line, verbatim-precise (R-END-02)"));
    ctx.rationale.push(
      "Spec Slam: claims emerge from their demonstration; hierarchy stays visible even in dense type (small qualifier, giant number).",
    );
    return scenes;
  },

  // T8 iPhone 18 Pro: teardown hook, fast worlds, match cut, centerpiece morph, assembly + reprise.
  "teardown-bookend": (ctx) => {
    const r = RHYTHM.energetic;
    const scenes: Scene[] = [
      mediaScene(
        ctx,
        0,
        2.0,
        "heroReveal",
        "hardCut",
        "Teardown hook: internals suspended, slow orbit (18 Pro bookend)",
      ),
    ];
    const n = Math.min(Math.max(ctx.visual.length, 3), 5);
    for (let i = 1; i < n; i++) {
      scenes.push(
        mediaScene(
          ctx,
          i,
          0.74,
          "captionFeature",
          i === Math.floor(n / 2) ? "matchCut" : "hardCut",
          i === Math.floor(n / 2)
            ? "Match cut: shape + motion vector carried across scenes (f2046)"
            : "World montage (~0.74s avg)",
        ),
      );
    }
    scenes.push(
      mediaScene(ctx, 0, 2.0, "heroReveal", "morph", "Centerpiece morph into the reveal (17-69f regime, R-TR-04)"),
    );
    // assembly: earlier worlds reprise in ~1s shots, colorway swaps inside blur frames.
    for (let i = n - 1; i >= 1; i--) {
      scenes.push(
        mediaScene(
          ctx,
          i,
          1.0,
          "captionFeature",
          "blurSwap",
          "Assembly reprise: every world returns in ~1s, colorway swaps in blur (f4031-4055)",
          { tints: [pick(ACCENTS, 0).value, pick(ACCENTS, 2).value], tintAt: [0.5] },
        ),
      );
    }
    scenes.push(buildTeardown(ctx, r.wordCardBeat, "blackBeat"));
    scenes.push(endCard(ctx, r.endCard, "Static wordmark + disclaimer held to last frame (18 Pro S128)"));
    ctx.rationale.push(
      "Teardown Bookend: the ending completes the opening action (assembly reverses teardown); ~71% of cuts near onsets by choice, never forced (R-AUD-02).",
    );
    return scenes;
  },

  // T9 iPhone Air: void hero, lifestyle vignettes with punch reframes, 8% pulse close.
  levitation: (ctx) => {
    const r = RHYTHM.premium;
    const scenes: Scene[] = [
      mediaScene(
        ctx,
        0,
        2.4,
        "heroReveal",
        "hardCut",
        "Extreme-profile hero in the void, slow drift (iPhone Air hook)",
      ),
    ];
    const n = Math.min(Math.max(ctx.visual.length, 2), 4);
    for (let i = 0; i < n; i++) {
      scenes.push(
        mediaScene(
          ctx,
          i,
          1.9,
          "captionFeature",
          i % 2 ? "punchReframe" : "hardCut",
          i % 2
            ? "Punch reframe: instant scale change banked as a boundary (R-TR-08)"
            : "Usage vignette, sparse overlay",
          i % 2 ? { punch: true } : undefined,
          i % 2 ? undefined : claim(ctx, i),
        ),
      );
    }
    scenes.push(mediaScene(ctx, 0, 2.2, "heroReveal", "matchCut", "The object returns to the void (restatement)"));
    scenes.push(
      endCard(ctx, r.endCard, "Wordmark + legal with an 8% brightness pulse (iPhone Air close)", { pulse: 0.08 }),
    );
    ctx.rationale.push(
      "Levitation: one idea carried through every demonstration; overlay type stays sparse (most text lives in the UI).",
    );
    return scenes;
  },

  // T10 HomeView: domestic montage, in-scene captions, story clocks, at most one fade.
  "home-story": (ctx) => {
    const r = RHYTHM.minimal;
    const phoney = /\b(day|morning|phone|app|lock)\b/i.test(ctx.u.words.join(" ") + " " + (ctx.u.subject ?? ""));
    const scenes: Scene[] = [
      phoney
        ? {
            id: uid(),
            kind: "lockCard",
            assetIds: [],
            duration: 1.6,
            words: [ctx.name ?? "Your story"],
            transitionIn: "hardCut",
            accent: "#ffffff",
            intent: "Diegetic story clock, never the 9:41 signature (CE-06)",
            flags: { clock: "story", clockTime: storyTime(0) },
          }
        : wordScene(
            ctx.endTitle.split(" ").slice(0, 6),
            1.6,
            "hardCut",
            "#ffffff",
            "Opens on the name in type; home-story keeps story clocks for day-in-the-life briefs (CE-06)",
          ),
    ];
    const nl = ctx.features.length ? 0 : wholeLines(ctx).length;
    const n = Math.min(Math.max(ctx.visual.length, 3, nl), 5);
    for (let i = 0; i < n; i++) {
      scenes.push(
        mediaScene(
          ctx,
          i,
          1.7,
          "captionFeature",
          i === n - 1 ? "fadeBlack" : "hardCut",
          i === n - 1
            ? "The film's one fade-to-black, before the restatement (HomeView f4353)"
            : "Domestic vignette, caption slides in-shot (R-TYP-03)",
          undefined,
          claim(ctx, i) ?? (ctx.features.length ? undefined : wholeLines(ctx)[i]) ?? undefined,
        ),
      ); // unused brief sentences become caption slots, whole
    }
    scenes.push(
      mediaScene(ctx, 0, 2.0, "heroReveal", "hardCut", "Wide settle: the room, the screen, the day (restatement)"),
    );
    scenes.push(endCard(ctx, r.endCard, "Quiet close; the home line becomes the wordmark (HomeView f174-182)"));
    ctx.rationale.push(
      "Home Story: ~1.7s average shots, captions carry features in-shot; story-time clocks only (7:03 onward); no one-frame black beats in this register.",
    );
    return scenes;
  },

  // T11 MacBook Neo: near-continuous flow; swaps and morphs carry rhythm; dim-room beat.
  "one-take": (ctx) => {
    const r = RHYTHM.premium;
    const scenes: Scene[] = [
      mediaScene(ctx, 0, 3.2, "heroReveal", "hardCut", "Hero spin; the colorway swaps inside blur frames (R-TR-01)", {
        tints: [pick(ACCENTS, 0).value, pick(ACCENTS, 4).value],
        tintAt: [1.1, 2.2],
      }),
    ];
    const n = Math.min(Math.max(ctx.visual.length, 2), 3);
    for (let i = 0; i < n; i++)
      scenes.push(
        mediaScene(
          ctx,
          i + 1,
          3.0,
          "captionFeature",
          "morph",
          "Capability vignette flows in: morphs, not cuts (R-TR-04)",
        ),
      );
    // dim-room contrast beat: the piece's only hard cuts, grouped (Neo dim-room sequence).
    scenes.push(
      mediaScene(
        ctx,
        0,
        0.8,
        "captionFeature",
        "hardCut",
        "Dim-room contrast beat 1/2: the only hard cuts in the film (Neo)",
        { dim: true },
      ),
    );
    scenes.push(mediaScene(ctx, 1, 0.8, "captionFeature", "hardCut", "Dim-room contrast beat 2/2", { dim: true }));
    scenes.push(
      wordScene(
        ctx.title.split(" "),
        1.6,
        "morph",
        "#ffffff",
        "Type-on title: characters appear over ~4 frames (Neo f5105-5109)",
        { typeOn: true },
      ),
    );
    scenes.push(endCard(ctx, r.endCard, "Restrained close; the name arrives late and small (Neo)"));
    ctx.rationale.push(
      "One Take: contrast makes pace - the continuous flow needs its two dark hard cuts; rhythm rides swaps and morphs, never the beat (0/4 hard cuts near onsets).",
    );
    return scenes;
  },

  // T12 iPhone Duo: lock-screen hook, posture swaps in-shot, day-night cycle, capture flash.
  "posture-chain": (ctx) => {
    const r = RHYTHM.minimal;
    const scenes: Scene[] = [
      {
        id: uid(),
        kind: "lockCard",
        assetIds: [],
        duration: 1.6,
        words: [ctx.name ?? "Duo"],
        transitionIn: "hardCut",
        accent: "#ffffff",
        intent: "Lock-screen hook: 9:41 + Wed Apr 1, the verified signature pair (R-SIG-01)",
        flags: { clock: "signature" },
      },
    ];
    const a0 = ctx.visual[0]?.id,
      a1 = (ctx.visual[1] ?? ctx.visual[0])?.id;
    scenes.push({
      id: uid(),
      kind: "captionFeature",
      assetIds: [a0, a1].filter(Boolean) as string[],
      duration: 2.6,
      words: [],
      caption: claim(ctx, 1) ?? undefined,
      transitionIn: "hardCut",
      accent: pick(ACCENTS, 4).value,
      intent: "Posture swap in-shot: the object transforms across 10-20 frames (R-TR-09)",
      flags: { swapToAt: 1.3 },
    });
    scenes.push(
      mediaScene(
        ctx,
        2,
        2.6,
        "heroReveal",
        "hardCut",
        "Stand mode: a full day-night lighting cycle in one held shot (R-COL-04)",
        { dayNight: true },
      ),
    );
    scenes.push(
      mediaScene(
        ctx,
        1,
        1.6,
        "captionFeature",
        "hardCut",
        "Half-fold capture: a one-frame in-shot flash (duo f4109)",
        { flashAt: 0.8, flashColor: "#ffffff" },
        claim(ctx, 3),
      ),
    );
    scenes.push(
      mediaScene(ctx, 0, 1.6, "captionFeature", "hardCut", "Refold to closed: the phone premise restated (bookend)"),
    );
    scenes.push(
      endCard(ctx, r.endCard, "Wipe-in wordmark on off-white; legal identical across repeats (Duo close)", {
        cardTheme: "light",
      }),
    );
    ctx.rationale.push(
      "Posture Chain: the product mechanic connects every demonstration; each visible action pairs with its result (R-UI-03).",
    );
    return scenes;
  },

  "before-after": (ctx) => {
    const scenes: Scene[] = [];
    const A = "Before";
    const B = "After";
    scenes.push(wordScene([A], 1.2, "hardCut", "#9a9a9a", "State A named, small (before/after grammar)"));
    scenes.push(mediaScene(ctx, 0, 2.6, "heroReveal", "hardCut", "State A held: the before, undisturbed"));
    scenes.push(
      mediaScene(
        ctx,
        ctx.visual.length > 1 ? 1 : 0,
        2.6,
        "heroReveal",
        "blurSwap",
        "The change hides in one motion-blur frame (R-TR-01)",
      ),
    );
    scenes.push(
      mediaScene(
        ctx,
        ctx.visual.length > 1 ? 1 : 0,
        1.4,
        "captionFeature",
        "punchReframe",
        "Punch reframe into the result detail (R-TR-08)",
        { punch: true },
      ),
    );
    scenes.push(
      wordScene([B], 1.2, "hardCut", "#ffffff", "State B lands with a one-frame flash (R-TR-07)", {
        flashAt: 0.15,
        flashColor: pick(ACCENTS, 2).value,
        typeOn: true,
      }),
    );
    scenes.push(endCard(ctx, 1.6, "Quiet close, held to the last frame"));
    ctx.rationale.push(
      "Before/After: the digest's 10s comparison vocabulary - blur-masked swap, punch reframe, flash insert; slow reveal by held take, not fades.",
    );
    return scenes;
  },
};

// Borrowable blocks for regime mixing: short, self-contained vocabularies that sit
// inside another regime's frame without breaking its skeleton.
const BORROW_BLOCKS: Partial<Record<RegimeId, (ctx: Ctx) => Scene[]>> = {
  // Stats in the brief earn a spec-slam moment inside any film: giant numeral, small qualifier.
  "spec-slam": (ctx) => {
    if (!ctx.stats.length) return [];
    return ctx.stats
      .slice(0, 2)
      .map((s, i) =>
        wordScene(
          [ctx.name ?? "Now", s],
          i === 0 ? 1.6 : 1.2,
          "hardCut",
          "#ffffff",
          "Borrowed spec beat: numeral 3-6x the qualifiers (R-TYP-01)",
          { qualifier: "As stated in your brief" },
        ),
      );
  },
  // App/software nouns earn one content bridge: the world becomes the same content on a screen.
  "screen-bridge": (ctx) => [
    mediaScene(ctx, 0, 2.2, "captionFeature", "hardCut", "Borrowed bridge pre-state: world fullscreen (R-UI-04)"),
    mediaScene(
      ctx,
      0,
      2.2,
      "captionFeature",
      "morphZoom",
      "Borrowed bridge post-state: same content on the device screen",
      { deviceFrame: true, uiOnBlack: true },
    ),
  ],
  // Sale/drop energy earns a three-card volley inside a slower film.
  "word-volley": (ctx) =>
    hookSeq(ctx)
      .slice(0, 3)
      .map((w, i) =>
        wordScene(
          [w],
          0.584,
          "hardCut",
          i ? pick(ACCENTS, 0).value : "#ffffff",
          "Borrowed volley card, one word per card (R-TYP-01)",
        ),
      ),
};

// ---------- plain-language reasons ----------
export const KIND_LABEL: Record<Scene["kind"], string> = {
  wordCard: "Title card",
  heroReveal: "Hero clip",
  buildTeardown: "Statement",
  captionFeature: "Clip + caption",
  lockCard: "Phone-screen card",
  endCard: "End card",
  motif: "Motion graphic",
};

const q = (t: string) => `"${t}"`;
function clipName(ctx: Ctx, scene: Scene, assets: MediaAsset[]): string {
  const id = scene.assetIds[0];
  if (!id) return "a placeholder (add a clip to replace it)";
  const idx = ctx.visual.findIndex((a) => a.id === id);
  const a = assets.find((x) => x.id === id);
  return a?.placeholder
    ? `sample clip ${idx + 1}`
    : a?.kind === "image"
      ? `your photo ${idx + 1}`
      : `your clip ${idx + 1}`;
}

function plainReason(ctx: Ctx, scene: Scene, i: number, total: number, assets: MediaAsset[]): string {
  const f = scene.flags ?? {};
  const words = scene.words.join(" ");
  const clip = clipName(ctx, scene, assets);
  const cap1 = scene.caption ? ` with ${q(scene.caption)} over it` : "";
  let base: string;
  switch (scene.kind) {
    case "wordCard":
      if (f.wordPerform === "stretch")
        base = `${q(words)} stretches out to act out its own meaning. A small bit of fun.`;
      else if (f.wordPerform) base = `${q(words)} pile up on screen the way the idea does.`;
      else if (f.monospace) base = `A code-style card for a techy beat.`;
      else if (f.qualifier) base = `${q(words)}: the big number comes first, the small explanation sits under it.`;
      else if (i === 0) base = `Opens on ${q(words)} so people know right away what this is.`;
      else base = `${q(words)} keeps the pace up: one short idea per card.`;
      break;
    case "buildTeardown":
      base = `Says ${q(words)} one word at a time, then takes it apart in reverse so the idea sticks.`;
      break;
    case "lockCard":
      base =
        f.clock === "signature"
          ? `A phone lock-screen card sets the scene before the first clip.`
          : `A lock-screen card with a story time (${f.clockTime ?? "7:03"}) sets the scene.`;
      break;
    case "endCard":
      base = `Ends on ${q(words)}${scene.caption ? ` and ${q(scene.caption)}, as you asked` : ""}.${scene.caption ? " Type the exact text before you export." : ""}`;
      break;
    case "heroReveal":
      base = `A long, steady look at ${clip}${cap1}.`;
      break;
    default:
      if (f.deviceFrame) base = `The same clip again, this time inside a screen frame so it reads as an app or device.`;
      else if (f.rotate180)
        base = `${clip[0].toUpperCase() + clip.slice(1)} turned upside down once, for a surprise${cap1}.`;
      else if (f.dim) base = `A dark, fast beat for contrast${cap1}.`;
      else if (f.swapToAt != null)
        base = `${clip[0].toUpperCase() + clip.slice(1)} changes shape in the middle of the shot${cap1}.`;
      else if (f.dayNight) base = `The light moves from day to night inside one shot.`;
      else if (f.punch) base = `A quick zoom in to push the point${cap1}.`;
      else base = `Shows ${clip}${cap1}.`;
  }
  const extra: Record<string, string> = {
    blackBeat: " A short dark beat sets the next section apart.",
    fadeBlack: " This is the only fade to black in the film.",
    morph: i > 0 ? " It melts into the shot before it." : "",
    blurSwap: " The change hides inside a quick blur.",
    morphZoom: " The picture pushes into the screen.",
    punchReframe: " An instant zoom marks the change.",
    matchCut: i > 0 ? " The shape carries over from the shot before." : "",
  };
  const shown = i > 0 && i < total - 1 ? (extra[scene.transitionIn] ?? "") : "";
  return base + shown;
}

// ---------- entry point ----------
export interface PlanOptions {
  templateName?: string;
  aspect?: Aspect;
  duration?: number; // length picked with the length chips
}

export function planEdit(
  brief: string,
  assets: MediaAsset[],
  styleOverride?: PlanStyle,
  regimeOverride?: RegimeId,
  opts: PlanOptions = {},
): EditPlan {
  const u = understand(brief);
  const styleKnown = styleOverride ?? u.style;
  const regime = regimeOverride ?? detectRegime(brief, styleKnown, u);
  const meta = REGIMES[regime];
  const targetDuration = opts.duration ?? u.duration;
  const aspect: Aspect = opts.aspect ?? u.aspectHint ?? "16:9";
  const tpl = opts.templateName ?? null;
  // Words that describe style, offers or format are never a business name.
  const NOT_A_NAME = new Set([
    ...TONE_WORDS,
    "funny",
    "fun",
    "cool",
    "off",
    "sale",
    "discount",
    "deal",
    "deals",
    "offer",
    "demo",
    "stats",
    "numbers",
    "faster",
    "performance",
    "speed",
    "before",
    "after",
    "makeover",
    "comparison",
    "colorful",
    "colourful",
    "new",
    "best",
    "great",
    "good",
    "nice",
  ]);
  const nameOk = (w: string) => !NOT_A_NAME.has(w.toLowerCase());
  const subjectToks = u.subject && u.subjectStrong ? u.subject.split(/[ -]+/).filter(nameOk) : [];
  const subjectTitle = subjectToks.length ? titleCase(subjectToks.join(" ")) : null;
  const content = tpl
    ? tpl.toLowerCase().split(/\s+/)
    : u.phrases
        .map((ph) =>
          ph
            .split(" ")
            .filter((w) => !JUNK.has(w) && !DIRECTING.has(w))
            .join(" "),
        )
        .filter(Boolean);
  // One display name everywhere: cards, end card, the name field and the heard card carry
  // the same words. A guess is labelled as a guess. With nothing usable, no name is guessed
  // and the end card shows a neutral placeholder the user can overwrite.
  const nameWords = content.filter(nameOk).slice(0, 3);
  const wordTitle = nameWords.length ? titleCase(nameWords.join(" ")) : null;
  const name: string | null =
    tpl ?? (u.brand ? (/\s(?:&|and)\s/i.test(u.brand) ? u.brand : u.brand.replace(/['’]s$/i, "")) : null); // only a name the user capitalized or introduced with for/called/named
  void subjectTitle;
  void wordTitle;
  const stats = (
    brief.match(
      /\b\d[\d,]*(?:\.\d+)?(?:x|%)(?: off)?|\b\d[\d,]*\+?\s(?:customers|clients|users|members|reviews|orders|downloads|subscribers)\b/gi,
    ) ?? []
  )
    .map((x) => x.toLowerCase())
    .slice(0, 2);
  const ctx: Ctx = {
    src: brief,
    u,
    brand: tpl ? null : name,
    features: tpl ? [] : [...(u.problem ? [u.problem] : []), ...u.features].slice(0, 5),
    cta: tpl ? null : u.ending && name && u.ending.toLowerCase() === name.toLowerCase() ? null : u.ending,
    endTitle: name ?? "Your name here",
    templateMode: !!tpl,
    content,
    stats,
    visual: assets.filter((a) => a.kind !== "audio"),
    title: name ?? "Your name here",
    name,
    stat: stats[0] ?? null,
    rationale: [],
  };
  const plainWhy: string[] = [];
  plainWhy.push(`Video type: ${meta.name}. ${meta.blurb}`);
  const whyStyle =
    styleOverride && styleOverride !== u.style
      ? `Style set to ${styleOverride[0].toUpperCase()}${styleOverride.slice(1)} by your choice`
      : u.styleWhy; // no stale "Picked X because you said ..." after a recipe or style change
  if (!tpl) plainWhy.push(whyStyle + ".");
  if (!tpl && u.nounHits.length && !regimeOverride) {
    const w = [...new Set(u.nounHits.filter((h) => h.regime === regime).map((h) => h.word))].slice(0, 3);
    if (w.length) plainWhy.push(`Chose this type because of ${w.map(q).join(", ")} in your description.`);
  }
  if (stats.length) plainWhy.push(`You mentioned ${q(stats[0])}, so it gets a big-number card.`);
  if (u.brand) plainWhy.push(`Business name found: ${q(u.brand)}. It opens and closes the film.`);
  if (!tpl && !u.brand && !name)
    plainWhy.push(
      `No business name in your description, so the end card says "Your name here". Type yours in the name field above.`,
    );
  if (!tpl && !u.brand && name)
    plainWhy.push(
      `No business name in your description, so the film uses ${q(name)} from your words. Edit it in the name field above if it is wrong.`,
    );
  if (u.ending && u.ending !== "[ your logo ]") plainWhy.push(`Closing line from your description: ${q(u.ending)}.`);
  if (u.ending === "[ your logo ]")
    plainWhy.push(
      "You asked to end on the logo. Type your business name or line in the end card below before you export.",
    );
  if (!tpl && !ctx.features.length)
    plainWhy.push(
      "You didn't say what to show, so captions are suggestions. Describe what to show and re-plan for captions in your own words.",
    );
  if (targetDuration) plainWhy.push(`Length set to about ${targetDuration} seconds, as you asked.`);
  const advanced: string[] = [`${meta.name}: ${meta.cite}`];

  const scenes = PLANNERS[regime](ctx);

  // Regime mixing (D1 3.6: "a film can borrow across categories"). When the brief's
  // nouns point hard at a second regime, one block of its vocabulary joins the plan,
  // inserted before the restatement. Single-regime briefs are unchanged.
  if (!regimeOverride && !ctx.templateMode) {
    const scores = new Map<RegimeId, number>();
    for (const h of u.nounHits) scores.set(h.regime, (scores.get(h.regime) ?? 0) + h.weight);
    let second: RegimeId | null = null;
    let secondScore = 0;
    for (const [r, sc] of scores) {
      if (r !== regime && BORROW_BLOCKS[r] && sc >= 3 && sc > secondScore) {
        second = r;
        secondScore = sc;
      }
    }
    const blockFn = second ? BORROW_BLOCKS[second] : undefined;
    if (second && blockFn) {
      const block = blockFn(ctx);
      if (block.length) {
        const tail = scenes.findIndex((s) => s.kind === "buildTeardown" || s.kind === "endCard");
        scenes.splice(tail < 0 ? scenes.length : tail, 0, ...block);
        const w = [...new Set(u.nounHits.filter((h) => h.regime === second).map((h) => h.word))].slice(0, 3);
        plainWhy.push(
          `Mixed in ${/^[aeiou]/i.test(REGIMES[second].name) ? "an" : "a"} ${REGIMES[second].name.toLowerCase()} section because you mentioned ${w.map(q).join(", ")}.`,
        );
        advanced.push(
          `Mixed styles: the film keeps the ${REGIMES[regime].name.toLowerCase()} frame and borrows one block from the ${REGIMES[second].name.toLowerCase()} style, because a film can borrow across styles.`,
        );
      }
    }
  }
  // A repeated caption looks broken: keep the first, leave later repeats empty for the user to type.
  {
    const seenCap = new Set<string>();
    for (const sc of scenes) {
      if (!sc.caption || sc.kind === "endCard") continue;
      const k = sc.caption.trim().toLowerCase();
      if (regime === "before-after" && (k === "before" || k === "after")) {
        sc.caption = undefined;
        continue;
      }
      if (seenCap.has(k)) sc.caption = undefined;
      else seenCap.add(k);
    }
  }
  // Two moods in one brief ("calm film, fast punchy ending"): keep the calm pace, speed up the closing scenes.
  // One name card per film: a scene that only repeats the name of the scene next to it loses its words (the end card keeps the name).
  // A text-only scene (word card, build/teardown) with nothing to say is never kept: it is dropped.
  {
    const nameKey = (sc: Scene) =>
      sc.words
        .join(" ")
        .replace(/[.\s]+$/g, "")
        .toLowerCase();
    const textKey = (sc: Scene) =>
      (sc.words.join(" ") + " " + (sc.caption ?? ""))
        .replace(/[.\s]+$/g, "")
        .trim()
        .toLowerCase();
    for (let pass = 0; pass < 2; pass++) {
      // No two neighbouring scenes may carry the same text (a word card and the caption under the next clip, for example).
      scenes.forEach((sc, i) => {
        if (i === 0 || sc.kind === "endCard" || scenes[i - 1].kind === "endCard") return;
        const k = textKey(sc);
        if (k && k === textKey(scenes[i - 1])) {
          sc.words = [];
          sc.caption = undefined;
        }
      });
      scenes.forEach((sc, i) => {
        if (sc.kind === "endCard" || i === 0 || !sc.words.length || sc.words.length > 6) return;
        const k = nameKey(sc);
        if (
          k &&
          ((scenes[i - 1] && scenes[i - 1].kind !== "endCard" && nameKey(scenes[i - 1]) === k) ||
            (scenes[i + 1] && nameKey(scenes[i + 1]) === k))
        )
          sc.words = [];
      });
      for (let i = scenes.length - 1; i >= 0; i--) {
        const sc = scenes[i];
        if (
          (sc.kind === "wordCard" || sc.kind === "buildTeardown" || sc.kind === "lockCard") &&
          !sc.words.filter(Boolean).length &&
          !sc.caption &&
          scenes.length > 2
        ) {
          scenes.splice(i, 1); // the film gets shorter, or a requested length rescales every remaining scene evenly
        }
      }
    }
  }
  {
    const m = brief.match(
      /\b(calm|slow|quiet|warm|cozy|elegant|premium|minimal|clean|gentle|relaxed|cinematic)\b[\s\S]*\b(?:end|ends|ending|finish|close|closing|finale|last|final)\b[^.]*?\b(fast|quick|punchy|energetic|hype|upbeat|bold)\b/i,
    );
    const body = scenes.filter((x) => x.kind !== "endCard");
    if (m && !ctx.templateMode && body.length >= 3) {
      const cut = body.slice(-2);
      cut.forEach((x) => {
        x.duration = Math.max(0.6, Math.round(x.duration * 0.6 * 10) / 10);
      });
      const firstFast = scenes.indexOf(cut[0]) + 1;
      plainWhy.push(
        `Your description has two moods. Scenes 1 to ${firstFast - 1} keep the ${m[1].toLowerCase()} pace. Scenes ${firstFast} to ${scenes.indexOf(cut[1]) + 1} are cut faster, as you asked.`,
      );
      advanced.push(`Two moods mixed: scenes ${firstFast} and ${firstFast + 1} run about 40% shorter than the rest.`);
    }
  }
  advanced.push(
    "Sound: the soft bed gets accents by a fixed rule from measured Apple sound data (whoosh on about half the cuts, hit on text pops, riser into the end card, quieter under the end card). It was measured, nobody listened to it.",
  );
  advanced.push(
    "Shared structure: a hook inside 5 seconds, claims shown on screen, a restatement, a quiet end card, and one accent color throughout.",
  );

  let total = Math.round(scenes.reduce((a, s) => a + s.duration, 0) * 10) / 10;
  if (targetDuration && Math.abs(total - targetDuration) > 0.5) {
    const scale = targetDuration / total;
    let acc = 0;
    for (const s of scenes) {
      s.duration = Math.max(0.4, Math.round(s.duration * scale * 10) / 10);
      acc += s.duration;
    }
    const last = scenes[scenes.length - 1];
    last.duration = Math.max(0.4, Math.round((last.duration + (targetDuration - acc)) * 10) / 10);
    // A requested length never turns the end card into a long hold: anything over 4.5 s goes to the scenes before it.
    if (last.kind === "endCard" && last.duration > 4.5 && scenes.length > 1) {
      const extra = last.duration - 4.5;
      last.duration = 4.5;
      const body = scenes.slice(0, -1);
      body.forEach((x) => {
        x.duration = Math.round((x.duration + extra / body.length) * 10) / 10;
      });
    }
    total = Math.round(scenes.reduce((a, s) => a + s.duration, 0) * 10) / 10;
    advanced.push(`Scene timings scaled to fit ~${targetDuration}s (the pacing between scenes stays the same).`);
  }
  // Hold caps for every scene: text-only 4 s, end card 4.5 s, anything else 5 s. Excess goes evenly to scenes with room;
  // if nothing has room the film runs shorter than asked, and the plan says so.
  if (!tpl) {
    // A scene with no words, no caption and no footage (a placeholder clip) never holds past 3 s: dead air is worse than a short film.
    const blank = (sc: Scene) =>
      sc.kind !== "endCard" && !sc.words.join("").trim() && !(sc.caption ?? "").trim() && !sc.assetIds.length;
    const capOf = (sc: Scene) =>
      sc.kind === "endCard" ? 4.5 : blank(sc) ? 3 : sc.kind === "wordCard" || sc.kind === "buildTeardown" ? 4 : 5;
    let spare = 0;
    for (let pass = 0; pass < 6; pass++) {
      let excess = 0;
      scenes.forEach((sc) => {
        const c = capOf(sc);
        if (sc.duration > c) {
          excess += sc.duration - c;
          sc.duration = c;
        }
      });
      excess += spare;
      spare = 0;
      if (excess < 0.05) break;
      const room = scenes.filter((sc) => sc.duration < capOf(sc) - 0.05);
      if (!room.length) {
        spare = excess;
        break;
      }
      let given = 0;
      room.forEach((sc) => {
        const add = Math.min(capOf(sc) - sc.duration, excess / room.length);
        sc.duration = Math.round((sc.duration + add) * 10) / 10;
        given += add;
      });
      spare = Math.max(0, excess - given);
    }
    // A long requested length is filled with more footage scenes (never stretched past the caps).
    if (targetDuration && spare >= 1) {
      const endAt = scenes.length && scenes[scenes.length - 1].kind === "endCard" ? scenes.length - 1 : scenes.length;
      const beatCap = ctx.visual.length ? 4.5 : 3;
      const n = Math.min(8, Math.ceil(spare / beatCap));
      const each = Math.round((spare / n) * 10) / 10;
      for (let k = 0; k < n; k++)
        scenes.splice(
          endAt + k,
          0,
          mediaScene(
            ctx,
            scenes.length + k,
            each,
            "captionFeature",
            "hardCut",
            "Extra footage beat added to reach the length you asked for",
            { extraBeat: true },
            (() => {
              const c = claim(ctx, scenes.length + k);
              return c && !/\[NEED/.test(c) ? c : "";
            })(),
          ),
        );
      spare = 0;
    }
    // The name card needs time to read: about 2 s, taken from the longest other scene when that scene can spare it.
    // Exception: the film-7 name card is a small label held ~0.45 s (0.43 s measured), not a 2 s read.
    {
      const f0 = scenes[0];
      if (
        ctx.brand &&
        f0 &&
        f0.kind === "wordCard" &&
        !f0.flags?.nameLabel &&
        f0.words.join(" ") === ctx.brand &&
        f0.duration < 1.8
      ) {
        const need = Math.round((1.8 - f0.duration) * 10) / 10;
        const donor = scenes.slice(1, -1).sort((x, y) => y.duration - x.duration)[0];
        if (donor && donor.duration - need >= 2) donor.duration = Math.round((donor.duration - need) * 10) / 10;
        f0.duration = 1.8;
      }
    }
    // The "short dark beat" transition only suits a short scene.
    scenes.forEach((sc) => {
      if (sc.transitionIn === "blackBeat" && sc.duration > 3.2) sc.transitionIn = "hardCut";
    });
    const before = total;
    total = Math.round(scenes.reduce((a, x) => a + x.duration, 0) * 10) / 10;
    if (u.language === "other" && !targetDuration)
      plainWhy.push(
        `Takt did not read a length from your description, so this film runs about ${Math.round(total)} seconds. Pick 7 s, 15 s or 30 s above, or change the scenes below.`,
      );
    if (targetDuration && total < targetDuration - 0.6 && before >= total - 0.01) {
      plainWhy.push(
        `You asked for about ${targetDuration} seconds. Takt keeps every scene to 5 seconds at most so nothing sits still, so this film runs ${Math.round(total)} seconds. Add footage or words to make it longer.`,
      );
      advanced.push(
        `Length: capped at ${total}s (requested ${targetDuration}s). Hold limits: text 4s, end card 4.5s, other scenes 5s.`,
      );
    }
  }
  let tellsRemoved = 0;
  // Copy levers (marketing-psychology): only ever applied to facts the user supplied, or to a
  // visible [NEED] placeholder. Nothing is invented, and each use is disclosed in Advanced details.
  const proofM =
    brief.match(/\b(\d[\d,.]*\+?)\s+(customers|clients|users|reviews|members|people|teams|stars|students)\b/i) ??
    brief.match(/\brated\s+(\d(?:\.\d)?)(?:\s*(?:\/\s*5|stars?))?/i);
  const proofLine = proofM ? proofM[0].replace(/^rated/i, "Rated").replace(/^(\d)/, "$1") : null;
  const leverUse: string[] = [];
  let capIdx = 0;
  scenes.forEach((sc, i) => {
    sc.tech = techFor(sc);
    sc.intent = plainReason(ctx, sc, i, scenes.length, assets);
    let vo = "";
    let lever = "";
    const hasStat =
      ctx.stat && sc.words.some((w) => ctx.stat && ctx.stat.toLowerCase().includes(w.toLowerCase()) && /\d/.test(w));
    if (sc.kind === "endCard") {
      const real = ctx.cta && ctx.cta !== "[ your logo ]" ? ctx.cta : null;
      const bits = [ctx.name, real].filter(Boolean) as string[];
      vo = bits.length
        ? bits.map((b) => b.replace(/[.]+$/, "")).join(". ") + "."
        : NEED("your business name or closing line");
      if (real) lever = "ends on your own closing line";
      else if (bits.length) {
        vo += " " + NEED("a clear next step, such as a website or opening hours");
        lever = "needs a real detail from you, such as a website or opening hours";
      }
    } else if (sc.kind === "buildTeardown") {
      vo = sc.words.length ? sc.words.join(" ") + "." : "";
      if (hasStat) lever = "your number comes first";
    } else if (sc.kind === "wordCard") {
      vo = sc.words.join(" ") + (sc.words.length > 1 ? "." : "");
      if (/^your name here/i.test(vo)) vo = NEED("your business name");
      if (hasStat) lever = "your number comes first";
    } else if (sc.kind === "captionFeature" && sc.flags?.extraBeat) {
      vo = sc.caption || "";
    } else if (sc.kind === "captionFeature") {
      const k = capIdx++;
      if (sc.caption) {
        vo = sc.caption;
        lever = "your own words";
      } else if (k === 1) {
        vo = proofLine ? proofLine + "." : NEED("a real proof point, such as a customer count or a review quote");
        lever = proofLine ? "uses the figure you gave" : "needs a real number or review quote from you";
      } else {
        vo = NEED("one short line about what we see here");
      }
    }
    if (vo) {
      const cleaned = vo
        .split(/(\[NEED:[^\]]*\])/)
        .map((part) =>
          part.startsWith("[NEED:")
            ? part
            : (() => {
                const c = deAI(part);
                tellsRemoved += c.removed;
                return c.text;
              })(),
        )
        .join("");
      vo = cleaned
        .replace(/([^\s])(\[NEED:)/g, "$1 $2")
        .replace(/\s+/g, " ")
        .trim();
    }
    sc.vo = vo;
    if (lever) {
      sc.tech = `${sc.tech} Wording: ${lever}.`;
      leverUse.push(`line ${i + 1}: ${lever}`);
    }
  });
  if (leverUse.length)
    advanced.push(`Wording notes. Only your own facts are used, and gaps are marked: ${leverUse.join("; ")}.`);
  advanced.push(
    `Voiceover script: one line per scene, written from your brief's facts only. These lines are not in the exported film. The film plays music only. They are there for you to record or read out yourself. Gaps are marked with [NEED] placeholders and nothing is invented.${tellsRemoved ? ` Humanizer pass removed ${tellsRemoved} stock phrase${tellsRemoved === 1 ? "" : "s"}.` : ""}`,
  );
  advanced.splice(0, advanced.length, ...advanced.map(plainify).filter(Boolean));
  plainWhy.splice(0, plainWhy.length, ...plainWhy.map(plainify));
  scenes.forEach((sc) => {
    if (sc.tech) sc.tech = plainify(sc.tech);
    sc.intent = plainify(sc.intent);
  });
  // No footage: scenes that would be blank placeholders are left out. No decorative art stands in for a missing clip.
  // The film builds from type and name only; the editor says how many clip spots were left out so the user can add clips and re-plan.
  let leftOut = 0;
  if (!tpl && !assets.length) {
    for (let i = scenes.length - 1; i >= 0; i--) {
      const sc = scenes[i];
      if (
        sc.kind === "endCard" ||
        sc.assetIds.length ||
        sc.words.join("").trim() ||
        (sc.caption ?? "").trim() ||
        (sc.vo ?? "").trim()
      )
        continue; // a scene that carries a spoken fact or a [NEED] line stays as an open slot
      scenes.splice(i, 1);
      leftOut++;
    }
    // An open slot that carries a short real fact becomes a type card with that fact. A [NEED] slot stays in the plan
    // (the Editor must show what is missing), short, only the first two; it renders as a plain dark gap with its [NEED] line, never a glowing field.
    let needKept = 0;
    for (let i = scenes.length - 1; i >= 0; i--) {
      const sc = scenes[i];
      if (
        sc.kind === "endCard" ||
        sc.assetIds.length ||
        sc.words.join("").trim() ||
        (sc.caption ?? "").trim() ||
        !(sc.vo ?? "").trim()
      )
        continue;
      const vo = sc.vo!.trim();
      if (!/\[NEED/i.test(vo) && vo.length <= 40) {
        sc.kind = "wordCard";
        sc.words = [vo.replace(/[.!]+$/, "")];
        sc.duration = Math.min(sc.duration, 3);
      } else if (needKept < 2) {
        needKept++;
        sc.duration = Math.min(sc.duration, 1.2);
        sc.transitionIn = "hardCut";
        sc.flags = { ...(sc.flags ?? {}), openSlot: true };
      } // a gap never morphs: the blend would smear two [NEED] lines
      else {
        scenes.splice(i, 1);
        leftOut++;
      }
    }
    // A caption with no clip under it becomes a plain type card with the same words.
    scenes.forEach((sc) => {
      if (
        sc.kind === "captionFeature" &&
        !sc.assetIds.length &&
        (sc.caption ?? "").trim() &&
        !sc.words.join("").trim()
      ) {
        sc.kind = "wordCard";
        sc.words = [sc.caption!];
        sc.caption = undefined;
        sc.duration = Math.min(sc.duration, 4);
      }
    });
    // Closing the gaps can bring two identical cards together: keep one.
    const tx = (x: Scene) => `${x.words.join(" ")}|${x.caption ?? ""}`.trim().toLowerCase();
    for (let i = scenes.length - 1; i > 0; i--) {
      const a = scenes[i - 1],
        b = scenes[i];
      if (a.assetIds.length || b.assetIds.length || !a.words.join("").trim() || tx(a) !== tx(b)) continue;
      scenes.splice(b.kind === "endCard" ? i - 1 : i, 1);
    }
    // a plain whole-sentence card holds about as long as it takes to read (3+ words: 0.7 s + 0.3 s per word, 2.3 s at most). The longest on-screen text hold measured in the corpus is 2.25 s (films 1 and 2 only), so 3 s holds were longer than anything measured. Only ever shortens.
    scenes.forEach((x, xi) => {
      if (xi === 0) return;
      const t = x.words.length === 1 ? x.words[0] : "";
      const n = t.split(/\s+/).filter(Boolean).length;
      if (x.kind === "wordCard" && n >= 3 && !x.assetIds.length && !Object.values(x.flags ?? {}).some(Boolean)) {
        const h = Math.round(Math.min(2.3, Math.max(1.6, 0.7 + 0.3 * n)) * 10) / 10;
        if (x.duration > h) x.duration = h;
      }
    });
    total = Math.round(scenes.reduce((a, x) => a + x.duration, 0) * 10) / 10;
    if (leftOut)
      plainWhy.push(
        `${leftOut} spot${leftOut > 1 ? "s" : ""} for your clips ${leftOut > 1 ? "were" : "was"} left out because no footage is added yet. Add clips and press Re-plan to fill ${leftOut > 1 ? "them" : "it"}.${targetDuration && total < targetDuration - 1 ? ` The film is ${total} s, shorter than the ${targetDuration} s you asked for, until clips are added.` : ""}`,
      );
  }
  // brief sentences that did not become part of the film are listed verbatim ("I did not plan scenes for"), never reworded.
  if (!tpl) {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
    const film = norm(scenes.map((s) => `${s.words.join(" ")} ${s.caption ?? ""}`).join(" "));
    const DIRECT = new Set(
      "a an the for my our your and with in on of to at is be it its this that i we you me please make made film video promo ad clip short quick intro introducing meet presenting announcing launching unveiling say hello hi welcome calm slow warm fast punchy energetic premium minimal clean cosy cozy bold playful elegant soft modern simple tiktok reels instagram vertical youtube shorts seconds second sec s end ends ending close finish".split(
        " ",
      ),
    );
    const brandN = name ? norm(name).split(" ") : [];
    const dropped = brief
      .split(/(?<=[.!?])\s+|\n+/)
      .map((x) =>
        x
          .trim()
          .replace(/[.!?]+$/, "")
          .trim(),
      )
      .filter((x) => {
        if (x.length < 3) return false;
        const n = norm(x);
        if (film.includes(n)) return false;
        const fw = new Set(film.split(" "));
        const rest = n
          .split(" ")
          .filter((w) => w && !DIRECT.has(w) && !brandN.includes(w) && !/^\d+$/.test(w) && !fw.has(w));
        return rest.length > 0;
      })
      .slice(0, 5);
    if (dropped.length || u.unused?.length) {
      const keepOld = (u.unused ?? []).filter(
        (o) => !dropped.some((d) => d.toLowerCase().includes(o.toLowerCase())) && !film.includes(norm(o)),
      );
      u.unused = [...keepOld, ...dropped];
    }
  }
  const heard = makeHeard(u, aspect);
  heard.style = styleOverride ?? u.style;
  heard.styleWhy = whyStyle;
  if (tpl) heard.line = `${tpl}`;
  // Honest guessed name: the name field shows the same words the cards carry.
  if (!tpl) heard.brand = name;
  return {
    id: uid(),
    brief,
    style: meta.style,
    regime,
    scenes,
    totalDuration: total,
    createdAt: Date.now(),
    rationale: plainWhy,
    advanced,
    name: name ?? undefined,
    aspect,
    heard,
  };
}
