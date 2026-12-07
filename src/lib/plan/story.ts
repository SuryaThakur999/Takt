import type { EditPlan, Scene, StoryInput } from "../types";

// Story-first: brand name (+ optional hints) -> story beats -> scenes in the Apple-DNA motion language.
// Deterministic and local: a fixed beat sheet and a small copy bank, no model, no network.
// Honesty rules: the only facts are what the user typed. Lines from the copy bank are mood lines,
// flagged as drafts, and are confirmed at export. The proof slot and a missing closing line stay open.

const uid = () => Math.random().toString(36).slice(2, 10);

export const ANCHORS = ["rings", "wave", "cards"] as const;
const ANCHOR_NAME = { rings: "rings", wave: "a sound wave", cards: "a stack of cards" } as const;

// Draft lines: true of any business of the type, or of the experience in general. No facts, no
// numbers, no comparisons, no "we". Three variants per slot, picked by a seeded hash of the name.
type StoryType = "cafe" | "software" | "stay" | "other";
export const BANK: Record<StoryType, { hook: string[]; a: string[]; b: string[] }> = {
  cafe: {
    hook: ["Some mornings start slowly.", "The morning cup is quiet.", "Steam, then silence."],
    a: ["Pause. Sip. Begin.", "Warm hands, slow start.", "Stay a while."],
    b: ["Nowhere else to be.", "Unhurried, on purpose.", "Let the day wait."],
  },
  software: {
    hook: ["Too many tabs.", "Everything, everywhere, at once.", "Noise, all day."],
    a: ["Clear the clutter.", "Start with one thing.", "Make room to think."],
    b: ["Then, quiet.", "Start again.", "One thing at a time."],
  },
  stay: {
    hook: ["Arrive slowly.", "The road ends here.", "Leave the day outside."],
    a: ["Unpack. Exhale.", "Let the day slow.", "Rest comes easy."],
    b: ["Nowhere to rush.", "Stay a little longer.", "Just be here."],
  },
  other: {
    hook: ["Start with a name.", "Every idea starts small.", "Begin somewhere."],
    a: ["Say it simply.", "One clear idea.", "Keep it plain."],
    b: ["Then let it grow.", "Say it once.", "Leave some room."],
  },
};
export const BANNED =
  /\b(amazing|awesome|best|incredible|revolutionary|game-changing|ultimate|unleash|supercharge|magic|world-class|innovative|powerful|seamless|next-level|cutting-edge|passionate|premium|unique|perfect|love|journey|solutions|first|only|since|we|our)\b|[!\d]/i;
export const BANK_DE: Record<StoryType, { hook: string[]; a: string[]; b: string[] }> = {
  cafe: {
    hook: ["Manche Morgen beginnen langsam.", "Der Morgen, noch ganz still.", "Dampf, dann Ruhe."],
    a: ["Innehalten. Einschenken. Anfangen.", "Warme Hände, ruhiger Start.", "Ein wenig verweilen."],
    b: ["Nirgendwo sonst sein müssen.", "Ohne Eile, mit Absicht.", "Der Tag kann warten."],
  },
  software: {
    hook: ["Zu viele Tabs.", "Alles, überall, gleichzeitig.", "Den ganzen Tag Lärm."],
    a: ["Platz zum Denken schaffen.", "Mit einer Sache beginnen.", "Weniger Chaos."],
    b: ["Dann: Ruhe.", "Neu anfangen.", "Eins nach dem anderen."],
  },
  stay: {
    hook: ["Langsam ankommen.", "Die Straße bleibt zurück.", "Den Tag draußen lassen."],
    a: ["Auspacken. Durchatmen.", "Der Tag darf langsamer werden.", "Die Ruhe kommt von selbst."],
    b: ["Nichts drängt.", "Noch ein wenig bleiben.", "Einfach da sein."],
  },
  other: {
    hook: ["Es beginnt mit einem Namen.", "Jede Idee fängt klein an.", "Irgendwo anfangen."],
    a: ["Klar und einfach sagen.", "Eine klare Idee.", "Schlicht bleiben."],
    b: ["Dann darf es wachsen.", "Ein Satz reicht.", "Etwas Raum lassen."],
  },
};
export const BANNED_DE =
  /\b(beste[rsmn]?|einzigartig\w*|perfekt\w*|erste[rsmn]?|nur|seit|wir|unser\w*|revolution\w*|erstklassig|magisch\w*|leidenschaft\w*|premium|innovativ\w*|kraftvoll\w*|nahtlos\w*|lösung\w*|reise|ultimativ\w*)\b|[!\d]/i;
// Auto language: umlauts, ß, or common German business words in anything the user typed.
const DE_UML = /[äöüß]/i;
// ASCII-spelled German ("Backerei", "Baeckerei", "Rosterei") hits the same words: the text is folded (ä->a, ö->o, ü->u, ß->ss) before matching.
const DE_HINT =
  /\w(?:haus|hof|stube|wirtschaft|garten|werkstatt|schmiede|brauerei|brau|keller|muehle|muhle)\b|\b(und|der|die|das|mit|fuer|bae?ckerei|bae?ckstube|backstube|kaffee|roe?sterei|gasthaus|gasthof|ferienwohnung|pension|zahnarzt|friseur|blumen|werkstatt|metzgerei|apotheke|buchhandlung|gmbh|e\.k\.|ug)\b/i;
const foldDe = (t: string) =>
  t
    .replace(/ß/g, "ss")
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/Ä/g, "A")
    .replace(/Ö/g, "O")
    .replace(/Ü/g, "U");
export const TXT = {
  en: {
    needName: "[NEED: your business name]",
    needProof: "[NEED: a real proof point, such as a customer count or a review quote]",
    needNext: "[NEED: a clear next step, such as a website or opening hours]",
    fallbackName: "Your name here",
    gProof: "proof beat is empty. Type a real fact or review quote, or remove the scene",
    gEnd: "closing line is missing. Add a website, hours or an offer under the name",
    gName: "your business name is missing",
    gDraft: (t: string) => `"${t}" is a draft line written by Takt, not a fact about you`,
    gTitleHard: "Add your own words to export",
    gBodyHard: "Takt does not invent proof, a name or a closing line. Fill in every open spot to export.",
    gTitleSoft: (n: number) => `${n} spot${n === 1 ? "" : "s"} still unfinished`,
    gBodySoft: "Fix them first, or export as they are. Text in [brackets] is left out.",
    back: "Go back and fix",
    anyway: "Export anyway",
    scene: "Scene",
    i: {
      draft: "A line written by Takt from a fixed list. It says nothing about the business. Replace it with your own.",
      hook: (o: string) => "Hook. The film's one object (" + o + ") forms. ",
      beat: "Beat. ",
      name: "Your name lands. The object changes, it does not reset.",
      nameLine: " The line under it is yours.",
      own: "Your own line, as you typed it. The object changes again.",
      quiet: "A quiet beat with no words, so the next beat lands.",
      proof: "Proof beat. Takt does not invent proof. Add a real fact or review quote.",
      end: "Quiet end card with the name",
      endYes: " and your closing line.",
      endNo: ". Add a closing line (website, hours, offer) before you export.",
      ownWording: "Your own wording.",
      obj: { rings: "rings", wave: "a sound wave", cards: "a stack of cards" },
    },
    note: "Lines marked as drafts were written by Takt from a small fixed list. They say nothing about your business. Replace them with your own words. The pictures are motion graphics drawn on your computer, not AI-generated video.",
  },
  de: {
    needName: "[NEED: Name Ihres Betriebs]",
    needProof: "[NEED: ein echter Beleg, etwa eine Kundenzahl oder ein Bewertungszitat]",
    needNext: "[NEED: ein klarer nächster Schritt, etwa Website oder Öffnungszeiten]",
    fallbackName: "Ihr Name hier",
    gProof:
      "Der Beleg-Teil ist leer. Tragen Sie eine echte Tatsache oder ein Bewertungszitat ein, oder entfernen Sie die Szene",
    gEnd: "Die Schlusszeile fehlt. Ergänzen Sie unter dem Namen eine Website, Öffnungszeiten oder ein Angebot",
    gName: "Der Name Ihres Betriebs fehlt",
    gDraft: (t: string) => `„${t}“ ist eine Entwurfszeile von Takt, keine Tatsache über Sie`,
    gTitleHard: "Eigene Worte zum Exportieren ergänzen",
    gBodyHard:
      "Takt erfindet keinen Beleg, keinen Namen und keine Schlusszeile. Füllen Sie jede offene Stelle aus, um zu exportieren.",
    gTitleSoft: (n: number) => (n === 1 ? "1 Stelle noch offen" : `${n} Stellen noch offen`),
    gBodySoft: "Erst ergänzen oder so exportieren. Text in [Klammern] wird weggelassen.",
    back: "Zurück und ergänzen",
    anyway: "Trotzdem exportieren",
    scene: "Szene",
    i: {
      draft:
        "Eine Entwurfszeile, von Takt aus einer festen Liste gewählt. Sie sagt nichts über Ihr Unternehmen. Ersetzen Sie sie durch Ihre eigene.",
      hook: (o: string) => "Einstieg. Das zentrale Motiv (" + o + ") bildet sich. ",
      beat: "Zwischenteil. ",
      name: "Ihr Name erscheint. Das Motiv verwandelt sich, statt neu zu beginnen.",
      nameLine: " Die Zeile darunter stammt von Ihnen.",
      own: "Ihre eigene Zeile, so wie Sie sie getippt haben. Das Objekt verändert sich noch einmal.",
      quiet: "Ein stiller Moment ohne Worte, damit der nächste Teil Gewicht bekommt.",
      proof: "Beleg-Teil. Takt erfindet keine Belege. Tragen Sie eine echte Zahl oder ein Kundenzitat ein.",
      end: "Ruhige Schlusskarte mit dem Namen",
      endYes: " und Ihrer Schlusszeile.",
      endNo: ". Ergänzen Sie vor dem Export eine Schlusszeile (Website, Öffnungszeiten, Angebot).",
      ownWording: "Ihre eigenen Worte.",
      obj: { rings: "Ringe", wave: "eine Schallwelle", cards: "ein Kartenstapel" },
    },
    note: "Als Entwurf markierte Zeilen hat Takt aus einer kleinen festen Liste gewählt. Sie sagen nichts über Ihr Unternehmen. Ersetzen Sie sie durch eigene Worte. Die Bilder sind Bewegungsgrafiken, auf Ihrem Computer gezeichnet, kein KI-generiertes Video.",
  },
} as const;
export function detectLang(...texts: (string | undefined)[]): "en" | "de" {
  const t = texts.filter(Boolean).join(" ");
  return DE_UML.test(t) || DE_HINT.test(foldDe(t)) ? "de" : "en";
}
const ACCENT: Record<string, string> = { calm: "#8ecae6", bold: "#ff5a36", playful: "#ffd166", "": "#7c9cff" };
const TYPE_ANCHOR: Record<StoryType, "rings" | "wave" | "cards"> = {
  cafe: "rings",
  software: "cards",
  stay: "wave",
  other: "rings",
};
// mulberry32, seeded from a string hash: same name + same seed = same story.
function seeded(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const tidySay = (t: string) => t.replace(/(?<!\.)\.\.(?!\.)/g, "."); // words to say: never a doubled full stop
export const NAME_MAX = 80; // declared at input time (maxLength + visible note), never a silent cut
export const LINE_MAX = 80;
export function cleanName(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/[<>\[\]{}]/g, "")
    .trim()
    .slice(0, NAME_MAX);
}
const clip = (s: string | undefined, n: number) =>
  (s ?? "")
    .replace(/\s+/g, " ")
    .replace(/[\[\]]/g, "")
    .trim()
    .slice(0, n);

export function storyPlan(input: StoryInput): EditPlan {
  const name = cleanName(input.name);
  const feel = input.feel ?? "";
  const type: StoryType = input.type ?? "other";
  const anchor = input.anchor ?? TYPE_ANCHOR[type];
  const accent = ACCENT[feel];
  const what = clip(input.what, LINE_MAX);
  const line = clip(input.line, LINE_MAX);
  const ending = clip(input.ending, LINE_MAX);
  const seed = input.seed ?? 0;
  const rnd = seeded(name.toLowerCase() + "#" + seed);
  const pick = (v: string[]) => v[Math.floor(rnd() * v.length)];
  const lang: "en" | "de" =
    input.lang === "en" || input.lang === "de"
      ? input.lang
      : detectLang(input.name, input.what, input.line, input.ending);
  const BK = lang === "de" ? BANK_DE : BANK;
  const hook = pick(BK[type].hook),
    dA = pick(BK[type].a),
    dB = pick(BK[type].b);
  const T = TXT[lang];
  const display = name || T.fallbackName;
  const mk = (
    duration: number,
    words: string[],
    flags: Scene["flags"],
    intent: string,
    vo: string,
    caption?: string,
  ): Scene => ({
    id: uid(),
    kind: "motif",
    assetIds: [],
    duration,
    words,
    caption,
    transitionIn: "hardCut",
    accent,
    intent,
    tech: undefined,
    vo,
    flags: { anchor, ...flags },
  });
  const scenes: Scene[] = [
    mk(3.2, [hook], { stage: 0, draft: true }, T.i.hook(T.i.obj[anchor]) + T.i.draft, hook),
    mk(
      2.8,
      [display],
      { stage: 1, nameScene: true },
      T.i.name + (what ? T.i.nameLine : ""),
      tidySay(name) || T.needName,
      what || undefined,
    ),
    line
      ? mk(2.6, [line], { stage: 2 }, T.i.own, line)
      : mk(2.6, [dA], { stage: 2, draft: true }, T.i.beat + T.i.draft, dA),
    mk(1.8, [], { stage: 3 }, T.i.quiet, ""),
    mk(2.4, [], { stage: 1, slot: true }, T.i.proof, T.needProof),
    mk(2.2, [dB], { stage: 3, draft: true }, T.i.beat + T.i.draft, dB),
    {
      id: uid(),
      kind: "endCard",
      assetIds: [],
      duration: 3,
      words: [display],
      caption: ending || undefined,
      transitionIn: "hardCut",
      accent,
      intent: T.i.end + (ending ? T.i.endYes : T.i.endNo),
      vo: tidySay(
        ending ? `${display.replace(/[.]+$/, "")}. ${ending}` : `${display.replace(/[.]+$/, "")}. ${T.needNext}`,
      ),
      flags: { anchor },
    },
  ];
  // Feeling sets the pace and the colour: calm is slower and pale blue, bold is faster and orange-red, playful is a little quicker and yellow.
  const PACE: Record<string, number> = { calm: 1.25, bold: 0.85, playful: 0.92, "": 1 };
  if (PACE[feel] !== 1)
    scenes.forEach((sc) => {
      sc.duration = Math.round(sc.duration * PACE[feel] * 10) / 10;
    });
  const total = Math.round(scenes.reduce((a, s) => a + s.duration, 0) * 10) / 10;
  const drafts = scenes.filter((s) => s.flags?.draft).length;
  const rationale = [
    `Story made from the name ${name ? `"${name}"` : "(none given)"}${what ? ` and what you said it is: "${what}"` : ""}. Seven short parts, about ${Math.round(total)} seconds.`,
    feel
      ? `Feeling "${feel}": ${feel === "calm" ? "slower pace, pale blue" : feel === "bold" ? "faster pace, orange-red" : "a little quicker, yellow"}.`
      : "No feeling chosen: even pace, blue.",
    `Draft language: ${lang === "de" ? "German" : "English"}${(input.lang ?? "auto") === "auto" ? " (picked from your words; you can change it)" : ""}. The rest of Takt stays in English.`,
    `One object (${ANCHOR_NAME[anchor]}) stays on screen and changes, instead of a new picture every scene. All of it is drawn by Takt on your computer.`,
    drafts
      ? `${drafts} line${drafts === 1 ? " is a draft" : "s are drafts"}, picked from a small fixed list for the kind of business you chose. They say nothing about ${name || "the business"}. Replace them with your own words, or press Rewrite lines for others. Edited lines are kept.`
      : "Every line is yours.",
    "The proof part stays empty until you add a real fact. Takt does not make up numbers or reviews.",
    ending
      ? `Closing line from you: "${ending}".`
      : "No closing line yet. Add a website, hours or an offer on the end card.",
    ...(name ? [] : ['No name given, so the film says "Your name here".']),
  ];
  return {
    id: uid(),
    brief: `Story for ${display}`,
    style: feel === "bold" ? "energetic" : feel === "calm" ? "premium" : "minimal",
    scenes,
    totalDuration: total,
    createdAt: Date.now(),
    rationale,
    advanced: [
      "Story beat sheet: hook, name, beat, quiet beat, proof slot, beat, end card. Lines are chosen by a seeded hash of the name, so the same name gives the same story until you press Rewrite lines.",
      "Motion graphics are code-drawn. The shapes follow the Apple film study's patterns (one persistent object, hard cuts, a quiet beat, letter-by-letter fill). Exact curves are our own choice, not measured from Apple films.",
    ],
    name: name || undefined,
    userName: name || undefined,
    aspect: "16:9",
    story: { ...input, name, anchor, type, seed, lang: input.lang ?? "auto", resolvedLang: lang },
  };
}

// Rewrite: new draft lines, but lines the user has edited (draft flag cleared) are never touched.
export function rewriteDrafts(prev: EditPlan, patch?: Partial<StoryInput>): EditPlan {
  if (!prev.story) return prev;
  const next = storyPlan({
    ...prev.story,
    ...(patch ?? { seed: (prev.story.seed ?? 0) + 1 }),
    anchor: prev.story.anchor,
  });
  const scenes = next.scenes.map((sc, i) => {
    const old = prev.scenes[i];
    return old && old.flags?.draft !== true ? old : sc;
  });
  return {
    ...next,
    id: prev.id,
    scenes,
    totalDuration: Math.round(scenes.reduce((a, s) => a + s.duration, 0) * 10) / 10,
    madeWith: prev.madeWith,
    facts: prev.facts,
  };
}
