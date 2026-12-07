import type { Aspect, Heard, PlanStyle, RegimeId } from "../types";

// Brief understanding: pulls the user's own words (business, subject, features, ending,
// length, shape) out of a plain-language description. Local, rule-based, $0.

const ENERGY = [
  "fast",
  "energy",
  "energetic",
  "hype",
  "fun",
  "loud",
  "quick",
  "punchy",
  "exciting",
  "bold",
  "playful",
  "cheerful",
  "upbeat",
];
const PREMIUM = [
  "premium",
  "elegant",
  "luxury",
  "luxurious",
  "calm",
  "cinematic",
  "slow",
  "sleek",
  "dramatic",
  "refined",
];
const MINIMAL = [
  "minimal",
  "clean",
  "simple",
  "professional",
  "modern",
  "warm",
  "cozy",
  "friendly",
  "fresh",
  "quiet",
  "serious",
  "honest",
  "sober",
  "factual",
  "technical",
  "precise",
  "understated",
  "trustworthy",
];
export const TONE_WORDS = [...ENERGY, ...PREMIUM, ...MINIMAL, "pro"];

const ACRONYMS = new Set([
  "ai",
  "ui",
  "ux",
  "tv",
  "seo",
  "faq",
  "cta",
  "diy",
  "vr",
  "ar",
  "api",
  "saas",
  "crm",
  "b2b",
  "b2c",
  "pr",
  "hr",
  "it",
  "usa",
  "uk",
  "eu",
  "tiktok",
]);
// Category words, never a business name: "B2B analytics dashboard" is not called "B2B".
const GENERIC_NAME = new Set([
  "b2b",
  "b2c",
  "b2g",
  "d2c",
  "p2p",
  "saas",
  "paas",
  "ai",
  "ml",
  "api",
  "app",
  "apps",
  "web",
  "crm",
  "erp",
  "iot",
  "ar",
  "vr",
  "ux",
  "ui",
  "ecommerce",
  "e-commerce",
]);
const isGenericName = (s: string) => {
  const toks = s
    .toLowerCase()
    .split(/[\s-]+/)
    .filter(Boolean);
  return toks.length > 0 && toks.every((t) => GENERIC_NAME.has(t));
};
const IGNORE_CAPS = new Set([
  "I",
  "A",
  "The",
  "TikTok",
  "Instagram",
  "Reels",
  "YouTube",
  "Shorts",
  "Facebook",
  "LinkedIn",
  "WhatsApp",
  "Pinterest",
  "Snapchat",
  "Twitter",
  "Threads",
  "Etsy",
  "Shopify",
  "Amazon",
  "Takt",
  "Apple",
  "Google",
  "My",
  "Our",
  "German",
  "French",
  "Italian",
  "Swiss",
  "British",
  "English",
  "American",
  "Spanish",
  "Dutch",
  "Danish",
  "Swedish",
  "Japanese",
  "Korean",
  "Chinese",
  "Indian",
  "Austrian",
  "Vegan",
  "Organic",
  "Local",
  "Modern",
  "Luxury",
  "Premium",
  "Handmade",
  "Family",
  "Small",
  "New",
  "Fresh",
  "Natural",
  "Sustainable",
  "Independent",
  "Boutique",
]);
const DURATION_RE = /(\d+(?:\.\d+)?)\s*[- ]?(seconds?|secs?|minutes?|mins?|s\b)/i;

export function parseDurationFrom(brief: string): number | null {
  // A source length ("a 45-minute podcast") is not the target length: take the first value that fits a short film.
  const re = new RegExp(DURATION_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(brief))) {
    const n = parseFloat(m[1]);
    if (!Number.isFinite(n)) continue;
    const seconds = m[2].toLowerCase().startsWith("m") ? n * 60 : n;
    if (seconds >= 3 && seconds <= 120) return Math.round(seconds);
  }
  return null;
}

export const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);
export function properWord(w: string): string {
  const lw = w.toLowerCase();
  if (/^[a-z]\d[a-z]$/i.test(w) || ACRONYMS.has(lw)) return w.toUpperCase();
  if (/[A-Z]/.test(w.slice(1)) || /\d/.test(w)) return w; // user typed iPhone / 4K: keep
  return cap(w);
}
export const titleCase = (s: string) => s.split(/\s+/).filter(Boolean).map(properWord).join(" ");
const sentenceCase = (s: string) => {
  const t = s.trim().replace(/\s+/g, " ");
  return /^(?:https?:\/\/|www\.|[\p{L}\d-]+\.[a-z]{2,}\b)/iu.test(t) ? t : cap(t);
};

const LEAD = /^(?:the|a|an|my|our|your|their|some|all|its|his|her)\s+/i;
const clean = (s: string) =>
  s
    .replace(LEAD, "")
    .replace(/^[\s"'“”-]+|[\s"'“”.!?-]+$/g, "")
    .replace(/\s+/g, " ");

export interface NounHit {
  regime: RegimeId;
  weight: number;
  word: string;
}
const NOUNS: [RegimeId, number, string[]][] = [
  [
    "hero-reveal",
    2,
    [
      "sneaker",
      "sneakers",
      "shoe",
      "shoes",
      "watch",
      "headphones",
      "speaker",
      "bottle",
      "bag",
      "jacket",
      "gadget",
      "device",
      "laptop",
      "camera",
      "car",
      "bike",
      "product",
      "collection",
      "perfume",
      "jewelry",
      "jewellery",
      "furniture",
      "lamp",
      "chair",
      "coffee",
      "brand",
    ],
  ],
  [
    "screen-bridge",
    2,
    [
      "app",
      "website",
      "dashboard",
      "saas",
      "software",
      "platform",
      "tool",
      "demo",
      "tutorial",
      "walkthrough",
      "workflow",
      "ui",
      "screen",
    ],
  ],
  [
    "word-volley",
    2,
    ["sale", "discount", "offer", "deal", "deals", "price", "promo", "promotion", "launch", "drop", "hype"],
  ],
  [
    "home-story",
    2,
    [
      "shop",
      "store",
      "cafe",
      "café",
      "restaurant",
      "bakery",
      "salon",
      "studio",
      "gym",
      "florist",
      "flower",
      "flowers",
      "market",
      "bar",
      "hotel",
      "clinic",
      "story",
      "morning",
      "home",
      "lifestyle",
      "family",
      "vlog",
      "wedding",
      "day",
    ],
  ],
  ["world-morph", 2, ["travel", "trip", "holiday", "journey", "storybook", "dream", "worlds", "morph", "adventure"]],
  ["spec-slam", 2, ["spec", "specs", "benchmark", "stats", "numbers", "performance", "speed", "faster"]],
  ["before-after", 3, ["before", "after", "comparison", "compare", "transformation", "makeover"]],
  ["teardown-bookend", 3, ["teardown", "unboxing", "exploded", "internals", "flagship"]],
  ["levitation", 3, ["levitate", "floating", "float", "thin", "lightweight", "feather"]],
  ["posture-chain", 3, ["fold", "unfold", "foldable", "posture", "tent", "hinge", "transform"]],
  ["playful-reveal", 3, ["kids", "colorful", "colourful", "tablet", "drawing", "game", "games"]],
  ["build-teardown", 3, ["tagline", "thesis", "statement", "kinetic", "slogan"]],
  ["one-take", 3, ["continuous", "unbroken", "onetake"]],
];

export interface Understanding {
  brand: string | null;
  subject: string | null;
  subjectStrong: boolean; // subject came from "<noun> promo/ad/film", not a "for ..." clause (audience)
  tone: string[];
  duration: number | null;
  ending: string | null;
  features: string[];
  problem: string | null;
  aspectHint: Aspect | null;
  nounHits: NounHit[];
  style: PlanStyle;
  styleWhy: string;
  styleHit: boolean;
  confidence: "high" | "low";
  words: string[];
  language?: "en" | "other";
  featureVerbs?: string[]; // the user's own word before each feature (show, with, ...)
  unused?: string[]; // action phrases the user typed that the planner does not turn into scenes
  phrases: string[]; // the user's own content words kept together as phrases // other content words, in order
  offers?: string[]; // verbatim offers/stats from the brief, e.g. "30% off"
  casing?: Record<string, string>; // lowercase word -> the way the user wrote it
}

// A name never runs across a sentence end: "Blumen Margit. Show the bouquets" is "Blumen Margit".
function stopAtSentence(n: string): string {
  const out: string[] = [];
  for (const t of n.trim().split(/\s+/)) {
    if (/[.!?]$/.test(t) && t.length > 1 && !/^[A-Z]\.$/.test(t)) {
      out.push(t.replace(/[.!?]+$/, ""));
      break;
    }
    out.push(t);
  }
  return out.join(" ");
}

// A lowercase name after a cue ("called kaffee haus nord", "for kaffee haus nord, ..."). Kept exactly as typed.
// "called"/"named" are clear cues. "for/from/by" need 2 to 4 words and no common non-name word ("for kids", "for sale", "for a friend"): if unsure, no name.
const NAME_CUT = new Set(
  "end ends ending with and that which who in on at to so but then for from by of as is are it we i our my your the a an this that these those please make create build show".split(
    " ",
  ),
);
const NOT_NAME = new Set(
  "sale sales kids kid children friend friends instagram tiktok youtube reels social media ads ad promo promos launch event events offer offers discount discounts holiday holidays summer winter spring autumn black friday christmas easter birthday wedding business company companies customers customer everyone you us me them free now today tomorrow week month year seconds second sec secs minute vertical short quick brief film video app shop store website site web online new old best good great fun fast slow calm warm premium minimal energetic playful".split(
    " ",
  ),
);
function findLowerBrand(brief: string): string | null {
  const re = /\b(called|named|for|from|by)\s+(?=[\p{L}0-9])/giu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(brief))) {
    const strong = /^(called|named)$/i.test(m[1]);
    const rest = brief.slice(m.index + m[0].length);
    const toks = rest.split(/\s+/).filter(Boolean);
    const out: string[] = [];
    for (const raw of toks) {
      const w = raw.replace(/[,.;:!?]+$/u, "");
      const stopAfter = /[,.;:!?]$/u.test(raw) && !/^\d/.test(w);
      if (
        !w ||
        NAME_CUT.has(w.toLowerCase()) ||
        /^\d/.test(w) ||
        /^(?:https?:|www\.)/i.test(w) ||
        /@/.test(w) ||
        !/^[\p{L}0-9&'’-]+$/u.test(w)
      )
        break;
      out.push(w);
      if (stopAfter || out.length >= 4) break;
    }
    if (!out.length) continue;
    if (/^[A-ZÄÖÜ]/.test(out[0])) continue; // capitalised names are handled by the caps rules
    const lower = out.map((x) => x.toLowerCase());
    if (!strong && (out.length < 2 || lower.some((x) => NOT_NAME.has(x) || NAME_CUT.has(x) || TONE_WORDS.includes(x))))
      continue;
    if (strong && lower.every((x) => NOT_NAME.has(x))) continue;
    const name = out.join(" ");
    if (isGenericName(name)) continue;
    return name;
  }
  return null;
}

function findBrand(brief: string): string | null {
  const q = brief.match(/["“]([^"”]{2,40})["”]/);
  if (q) return titleCase(q[1].trim());
  const CAPSEQ =
    "([A-ZÄÖÜ][\\p{L}0-9&'’.-]*(?:\\s+(?:(?:&|\\+|and|und|de|di|van|von|der|den|la|le|du|del|el|et)\\s+)?[A-ZÄÖÜ][\\p{L}0-9&'’.-]*){0,3})";
  // "Introducing Lumen." / "Meet Lumen" / "Say hello to Lumen": a capitalised name after an announcing cue at a sentence start is the product or business name.
  const cue = brief.match(
    new RegExp(
      `(?:^|[.!?]\\s+)\\s*(?:[Ii]ntroducing|[Mm]eet|[Pp]resenting|[Aa]nnouncing|[Ll]aunching|[Uu]nveiling|[Ss]ay hello to|[Ss]ay hi to|[Ww]elcome to)\\s+${CAPSEQ}`,
      "u",
    ),
  );
  if (cue && /^[A-ZÄÖÜ]/.test(cue[1]) && !IGNORE_CAPS.has(cue[1].split(" ")[0]) && !isGenericName(cue[1]))
    return stopAtSentence(cue[1]).replace(/[.,]+$/, "");
  // the same cues with a lowercase name ("Say hi to kiwi."): a single lowercase word right after an explicit cue is kept exactly as typed.
  const lcue = brief.match(
    /(?:^|[.!?]\s+)\s*(?:[Ii]ntroducing|[Mm]eet|[Pp]resenting|[Aa]nnouncing|[Ll]aunching|[Uu]nveiling|[Ss]ay hello to|[Ss]ay hi to|[Ww]elcome to)\s+([a-z][\p{L}0-9&'’-]{1,24})(?=\s*(?:[.!?,]|$))/u,
  );
  if (lcue && !isGenericName(lcue[1]) && !/^(?:the|a|an|our|my|your|this|that|new|you|us|everyone|all)$/i.test(lcue[1]))
    return lcue[1];
  // a sentence that starts with a capitalised name and a plain verb ("Brew Lab opens a new roastery on Hafen Street.") is about that name.
  const sv = brief.match(
    new RegExp(
      `^\\s*${CAPSEQ}\\s+(?:now\\s+|just\\s+)?(?:opens|opened|launches|launched|offers|sells|brings|makes|presents|introduces|announces|is|are|has|have|returns|arrives|moves|serves|runs|builds|helps|turns)\\b`,
      "u",
    ),
  );
  if (sv && !IGNORE_CAPS.has(sv[1].split(" ")[0]) && !isGenericName(sv[1]) && sv[1].split(" ").length <= 3)
    return sv[1];
  const re = new RegExp(`\\b(?:for|called|named|from|at|by|of)\\s+${CAPSEQ}`, "u");
  const m = brief.match(re);
  if (m && !IGNORE_CAPS.has(m[1].split(" ")[0]) && !isGenericName(m[1]))
    return stopAtSentence(m[1]).replace(/[.,]+$/, "");
  const lead = brief.match(
    new RegExp(
      `^\\s*${CAPSEQ}\\s+(?:[\\p{L}]+\\s+)?((?:[Ss]hop|[Ss]tore|[Bb]akery|[Cc]afe|[Cc]afé|[Ss]alon|[Ss]tudio|[Rr]estaurant|[Gg]ym|[Bb]outique|[Bb]ar|[Cc]linic|[Aa]gency|[Aa]pp|[Bb]rand|[Rr]oasters|[Rr]oastery|[Kk]itchen|[Pp]izzeria|[Bb]rewery|[Gg]allery|[Dd]eli|[Dd]iner|[Pp]ub|[Bb]akers))\\b`,
      "u",
    ),
  );
  if (lead && !IGNORE_CAPS.has(lead[1].split(" ")[0]) && !isGenericName(lead[1])) {
    // A capitalized shop word is part of the name the user typed ("Bean There Cafe"). A lone lowercase-noun lead ("Coffee shop") is not a clear name.
    const full = /^[A-ZÄÖÜ]/.test(lead[2]) ? `${lead[1]} ${lead[2]}` : lead[1];
    if (full.trim().split(/\s+/).length >= 2 && (full !== lead[1] || lead[1].trim().split(/\s+/).length >= 2))
      return stopAtSentence(full);
  }
  // A name at the very start with a clear joiner ("Petal & Stem", "H&M", "Ben & Jerry's", "Black + White", "Müller-Thurgau") is the business. It is never split.
  const first = brief.match(new RegExp(`^\\s*${CAPSEQ}`, "u"));
  if (first) {
    const c = stopAtSentence(first[1]).replace(/[.,]+$/, "");
    if (
      /(?:\s(?:&|\+)\s)|&|[A-ZÄÖÜ][\p{L}]*-[A-ZÄÖÜ]|['’]s$/u.test(c) &&
      !IGNORE_CAPS.has(c.split(" ")[0]) &&
      !isGenericName(c)
    )
      return c;
  }
  const lc = findLowerBrand(brief);
  if (lc) return lc;
  const re2 = new RegExp(CAPSEQ, "gu");
  let mm: RegExpExecArray | null;
  while ((mm = re2.exec(brief))) {
    if (mm.index === 0) continue;
    const first = mm[1].split(" ")[0];
    if (IGNORE_CAPS.has(first) || isGenericName(mm[1])) continue;
    if (/^[.!?]\s*$/.test(brief.slice(Math.max(0, mm.index - 2), mm.index))) continue;
    return stopAtSentence(mm[1]).replace(/[.,]+$/, "");
  }
  return null;
}

function findEnding(brief: string): { ending: string | null; rest: string } {
  const re =
    /\b(?:end(?:s|ing)?|finish(?:es)?|clos(?:e|es|ing)|last(?:ly)?|finally|cta|call to action)\b\s*(?:with|on|by|at|in|:)?\s*((?:[^,;.\n]|\.(?=\S))+)/i;
  const m = brief.match(re);
  if (!m) return { ending: null, rest: brief };
  let tail = m[1];
  let after = brief.slice((m.index ?? 0) + m[0].length);
  let eaten = 0;
  // A closing line often continues after a comma ("Mo-Fr 8-18 Uhr, www.acme.de/order"). Carry the next piece when it is an address, hours, phone or email.
  for (let i = 0; i < 3; i++) {
    const nx = after.match(/^\s*,\s*((?:[^,;\n]|\.(?=\S))+?)(?=[.!?]?(?:\s*(?:,|;|\n|$)))/);
    if (
      !nx ||
      !/(?:www\.|https?:|@|\b[\p{L}\d-]+\.(?:com|de|net|org|io|co|app|shop|eu|at|ch|uk|fr|nl|info|store|cafe)\b|\d)/iu.test(
        nx[1],
      )
    )
      break;
    tail += ", " + nx[1].trim();
    after = after.slice(nx[0].length);
    eaten += nx[0].length;
  }
  let m0 = brief.slice(m.index ?? 0, (m.index ?? 0) + m[0].length + eaten);
  // "... www.acme-shop.de for Acme Bakery": the trailing "for <Name>" is the business, not part of the closing line.
  const tf = tail.match(/\s+(?:for|by|from)\s+([A-ZÄÖÜ][\p{L}0-9&'’-]*(?:\s+[A-ZÄÖÜ][\p{L}0-9&'’-]*){0,3})\s*$/u);
  if (tf && tf.index !== undefined && /(?:www\.|https?:|@|\d|\.[a-z]{2,}\b)/i.test(tail.slice(0, tf.index))) {
    const at = m0.toLowerCase().lastIndexOf(tf[0].trim().toLowerCase());
    if (at > 0) {
      tail = tail.slice(0, tf.index);
      m0 = m0.slice(0, at);
    }
  }
  const text = clean(
    tail
      .replace(/^\s*(?:line|text|words?|title|tagline|slogan|headline)\s*[:\-]\s*/i, "")
      .replace(/\b(?:and|then)\b.*$/i, "")
      .replace(/\b(?:call[- ]to[- ]action|cta|button)\b/gi, "")
      .replace(/^[\s:;,]+|[\s:;,]+$/g, ""),
  );
  // "ends with a fast punchy sales push" is direction about the pace, never words to print.
  const DIRECTION =
    /\b(?:fast|quick|slow|punchy|calm|quiet|soft|strong|bold|big|energetic|upbeat|dramatic|emotional|warm|friendly|sales push|push|vibe|mood|tone|style|feel|finish|finale|energy|hype)\b/i;
  if (text && !/^["“]/.test(m[1].trim()) && DIRECTION.test(text) && text.split(" ").length > 1)
    return { ending: null, rest: brief.replace(m0, " ") };
  const rest = brief.replace(m0, " ");
  const quiet =
    /^(quiet|quietly|soft|softly|strong|strongly|bold|boldly|big|clean|cleanly|calm|calmly|simple|simply|low|warm|warmly)$/i;
  if (!text || quiet.test(text) || text.split(" ").length > 8) return { ending: null, rest };
  // "ends on the key quote" points at something the user has not typed. Nothing to print.
  if (
    /^(?:the |a |an |my |our )?(?:key|best|main|top|final|strongest|biggest|last) (?:quote|moment|line|part|point|takeaway|clip|shot|bit)s?$/i.test(
      text,
    )
  )
    return { ending: null, rest };
  // "ends on the logo": we don't have the logo, so render an obvious placeholder.
  if (/^(?:(?:the|my|our|your)\s+)?logo$/i.test(text)) return { ending: LOGO_PLACEHOLDER, rest };
  // "ends on the bag": a thing to show, not words to print. Only quoted text, a named line, or a plain phrase becomes the closing line.
  if (
    /^(?:the|a|an|my|our|your)\s+\p{L}+(?:\s+\p{L}+)?(?:\s+and\b.*)?$/iu.test(m[1].trim()) &&
    !/^["“]/.test(m[1].trim()) &&
    !/^(?:line|text|words?|title|tagline|slogan|headline)\b/i.test(m[1].trim())
  )
    return { ending: null, rest };
  return { ending: sentenceCase(text), rest };
}

export const LOGO_PLACEHOLDER = "[ your logo ]";

const FEATURE_RE =
  /\b(?:show(?:s|ing)?|highlight(?:s|ing)?|features?|includ(?:e|es|ing)|mention(?:s|ing)?|cover(?:s|ing)?|with)\b\s+([^,;.\n]+)/gi;

export function understand(brief: string): Understanding {
  // "no hype words", "without stock feel": a negated phrase is an instruction, never a detected mood or topic.
  const positive = brief.replace(
    /\b(?:no|not|without|avoid|never|zero|don't use|dont use)\s+(?:\p{L}+[- ]){0,1}\p{L}+(?:\s+(?:words?|feel|talk|language|style|look|vibe|music|cards?|text))?/giu,
    " ",
  );
  const lower = positive.toLowerCase();
  const words = new Set(lower.split(/[^a-zäöüß0-9]+/).filter(Boolean));
  const duration = parseDurationFrom(brief);
  const found = findEnding(brief);
  const rest = found.rest;
  // A website in the description is never dropped silently: it goes on the end card as typed, and the "I heard" line says so.
  const site =
    brief
      .match(
        /\b(?:https?:\/\/)?(?:www\.)?[\p{L}\d][\p{L}\d-]*(?:\.[\p{L}\d-]+)*\.(?:com|de|net|org|io|co|app|shop|eu|at|ch|uk|fr|nl|info|store|cafe)\b(?:\/[^\s,;]*)?/iu,
      )?.[0]
      ?.replace(/[.,;]+$/, "") ?? null;
  let ending = found.ending;
  if (site && !(ending && ending.toLowerCase().includes(site.toLowerCase()))) {
    const joined = ending && ending !== LOGO_PLACEHOLDER ? `${ending} · ${site}` : site;
    ending = joined.length <= 80 ? joined : (ending ?? site);
  }
  const brand = findBrand(rest);
  const NEG =
    /\b(?:no|not|without|avoid|never|zero|don't use|dont use)\s+(?:\p{L}+[- ]){0,1}\p{L}+(?:\s+(?:words?|feel|talk|language|style|look|vibe|music|cards?|text))?/giu;
  const restNoDur = (duration ? rest.replace(new RegExp(DURATION_RE.source, "gi"), " ") : rest).replace(NEG, " ");

  let aspectHint: Aspect | null = null;
  if (/\b(tiktok|reels?|shorts|vertical|9:16|portrait|instagram stor(?:y|ies))\b/i.test(brief)) aspectHint = "9:16";
  else if (/\b(square|1:1|instagram post)\b/i.test(brief)) aspectHint = "1:1";
  else if (/\b(16:9|youtube|landscape|widescreen)\b/i.test(brief)) aspectHint = "16:9";

  // Subject: the noun phrase before promo/ad/film/etc.
  const NOT_SUBJECT = new Set([
    ...TONE_WORDS,
    "a",
    "an",
    "the",
    "my",
    "our",
    "and",
    "with",
    "numbers",
    "proof",
    "short",
    "quick",
    "little",
    "nice",
    "good",
    "great",
    "new",
    "best",
    "small",
    "big",
    "for",
    "of",
    "second",
    "seconds",
    "sec",
    "secs",
    "minute",
    "minutes",
    "vertical",
    "tiktok",
    "reels",
    "instagram",
    "youtube",
    "shorts",
    "facebook",
    "linkedin",
    "whatsapp",
    "pinterest",
    "snapchat",
    "twitter",
    "story",
    "stories",
    "post",
    "feed",
    "square",
    "launch",
    "cut",
    "cuts",
    "make",
    "me",
    "create",
    "build",
    "shoot",
    "produce",
    "need",
    "want",
    "please",
    "get",
    "us",
    "day",
    "life",
    "daily",
    "colorful",
    "colourful",
    "fun",
    "cool",
  ]);
  let subject: string | null = null;
  let subjectStrong = false;
  const sm = restNoDur.match(
    /([\p{L}][\p{L}0-9-]*(?:[ -][\p{L}][\p{L}0-9-]*){0,2})\s+(?:promo(?:tion)?|ads?|advert(?:isement)?|video|film|reel|teaser|trailer|clip|launch|commercial|showcase|intro|story)\b/iu,
  );
  if (sm) {
    const toks = sm[1]
      .toLowerCase()
      .split(/[ -]+/)
      .filter((w) => !NOT_SUBJECT.has(w) && !GENERIC_NAME.has(w) && !/^\d+s?$/.test(w));
    const brandWords = new Set((brand ?? "").toLowerCase().split(/[ -]+/));
    const kept = toks.filter((w) => !brandWords.has(w)).slice(-2);
    if (kept.length) {
      subject = kept.join(" ");
      subjectStrong = true;
    }
  }
  if (!subject) {
    const am = restNoDur.match(
      /\b(?:for|about|of|selling|sell|promote|promoting)\s+(?:(?:my|our|the|a|an)\s+)?([\p{L}0-9][\p{L}0-9-]*(?:\s[\p{L}0-9][\p{L}0-9-]*){0,3})/iu,
    );
    if (am) {
      const toks = am[1]
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => !NOT_SUBJECT.has(w) && !GENERIC_NAME.has(w));
      const brandWords = new Set((brand ?? "").toLowerCase().split(/[ -]+/));
      const kept = toks.filter((w) => !brandWords.has(w)).slice(0, 2);
      if (kept.length) subject = kept.join(" ");
    }
  }

  // Directing talk ("fast cuts", "smooth transitions") is an instruction, never a caption.
  const FILLER = new Set(
    "fast slow cut cuts quick smooth transition transitions zoom zooms fade fades music background overlay text title titles caption captions voiceover footage shot shots scene scenes style".split(
      " ",
    ),
  );
  const PRODUCTION = new Set(
    "caption captions subtitle subtitles music transition transitions voiceover overlay overlays text title titles font fonts pacing cuts zoom zooms fade fades beat beats soundtrack".split(
      " ",
    ),
  );
  const features: string[] = [];
  const featureVerbs: string[] = [];
  let m: RegExpExecArray | null;
  FEATURE_RE.lastIndex = 0;
  while ((m = FEATURE_RE.exec(restNoDur))) {
    for (const part of m[1].split(/\band\b|&|\//i)) {
      const c = clean(part);
      const toks = c.toLowerCase().split(/\s+/);
      if (toks.length && (toks.every((t) => FILLER.has(t)) || toks.some((t) => PRODUCTION.has(t)))) continue;
      if (
        c.length >= 3 &&
        c.length <= 40 &&
        (!/^\d/.test(c) || /^\d+(?:\.\d+)?(?:x|%)/i.test(c)) &&
        !features.includes(sentenceCase(c))
      ) {
        features.push(sentenceCase(c));
        featureVerbs.push((m[0].match(/^[\p{L}]+/u)?.[0] ?? "with").toLowerCase());
      }
    }
  }
  const pm = restNoDur.match(/\b(?:problem|struggling with|tired of|no more|sick of)\b\s*(?:is|with)?\s*([^,;.\n]+)/i);
  const problem = pm ? sentenceCase(clean(pm[1])) : null;

  const tone = TONE_WORDS.filter((w) => words.has(w));
  const e = ENERGY.filter((w) => words.has(w));
  const pr = [...PREMIUM, "pro"].filter((w) => words.has(w));
  const mi = MINIMAL.filter((w) => words.has(w));
  let style: PlanStyle = "minimal";
  let styleWhy: string;
  const styleHit = e.length + pr.length + mi.length > 0;
  const q = (a: string[]) =>
    a
      .slice(0, 2)
      .map((x) => `"${x}"`)
      .join(" and ");
  const WARM = ["warm", "cozy", "cosy", "friendly", "welcoming", "inviting", "gentle"];
  const warm = WARM.filter((w) => words.has(w));
  if (e.length > pr.length && e.length >= mi.length) {
    style = "energetic";
    styleWhy = `Picked Energetic because you said ${q(e)}`;
  } else if (pr.length > e.length && pr.length >= mi.length) {
    style = "premium";
    styleWhy = `Picked Premium because you said ${q(pr)}`;
  } else if (mi.length && warm.length && mi.every((w) => WARM.includes(w))) {
    style = "minimal";
    styleWhy = `You said ${q(warm)}, so the film keeps a warm, unhurried pace and soft colors`;
  } else if (mi.length) {
    style = "minimal";
    styleWhy = `Picked Minimal because you said ${q(mi)}`;
  } else if (styleHit) {
    // Tied moods ("calm ... fast punchy"): the one named first sets the main style.
    const first = tone
      .map((w) => ({ w, i: lower.search(new RegExp(`\\b${w}\\b`)) }))
      .filter((x) => x.i >= 0)
      .sort((a, b) => a.i - b.i)[0].w;
    const other = tone.find((w) => (ENERGY.includes(w) ? "e" : "p") !== (ENERGY.includes(first) ? "e" : "p"));
    style = ENERGY.includes(first) ? "energetic" : "premium";
    styleWhy = `Your description mixes moods${other ? ` (${q([first, other])})` : ""}. Picked ${style === "energetic" ? "Energetic" : "Premium"} as the main style because you named ${q([first])} first`;
  } else {
    styleWhy = "Picked Minimal because your description had no mood words (try warm, bold, calm, fast)";
  }

  const nounHits: NounHit[] = [];
  for (const [regime, weight, keys] of NOUNS)
    for (const k of keys) if (words.has(k)) nounHits.push({ regime, weight, word: k });
  if (/\b(one|single)[ -](take|shot)\b/i.test(brief))
    nounHits.push({ regime: "one-take", weight: 3, word: "one take" });
  const offerM = brief.match(/\b\d[\d,.]*%(?: off)?/i);
  if (offerM) nounHits.push({ regime: "word-volley", weight: 2, word: offerM[0] });
  const confidence: "high" | "low" = nounHits.length || styleHit || brand || subject ? "high" : "low";

  const brandWords = new Set((brand ?? "").toLowerCase().split(/[ -]+/));
  const stop = new Set(
    "another other others any each every both several many few such same anybody everyone funny fun cool playful quirky cozy cosy elegant modern sleek clean simple nice good great beautiful lovely soft tone tones softly reel reels tiktok instagram shorts youtube vertical square landscape promo promotion ad ads teaser trailer clip commercial a an the and or of for to in on with my our your their this that it is are be make me create edit video film about from into show end ends begin start second seconds fast slow cut cuts small big numbers proof music background transition transitions text title titles caption captions overlay zoom fade fades voiceover clips footage shot shots scene scenes style smooth like want need please just really very things something stuff more most some new get go goes launch launching short quick quickly brief little long tiny".split(
      " ",
    ),
  );
  const content = restNoDur
    .replace(/[^\p{L}0-9\s']/gu, " ")
    .split(/\s+/)
    .map((x) => x.toLowerCase())
    .filter(
      (x) => x.length > 1 && !stop.has(x) && !TONE_WORDS.includes(x) && !brandWords.has(x) && !/^\d+(s|x|%)?$/.test(x),
    );

  // Phrases: runs of the user's own content words that sat next to each other, up to three words.
  const phrases: string[] = [];
  let run: string[] = [];
  const flush = () => {
    if (run.length) phrases.push(run.join(" "));
    run = [];
  };
  for (const tok of restNoDur.replace(/[^\p{L}0-9\s'-]/gu, " | ").split(/\s+/)) {
    const x = tok.toLowerCase();
    const ok =
      x.length > 1 &&
      x !== "|" &&
      !stop.has(x) &&
      !TONE_WORDS.includes(x) &&
      !brandWords.has(x) &&
      !/^\d+(s|x|%)?$/.test(x);
    if (!ok) {
      flush();
      continue;
    }
    run.push(x);
    if (run.length === 4) flush();
  }
  flush();

  const casing: Record<string, string> = {};
  for (const w of brief.split(/[^\p{L}0-9'’-]+/u)) if (w && !(w.toLowerCase() in casing)) casing[w.toLowerCase()] = w;
  // Takt plans in English. A description in another language would be guessed at, and a guess shown as "heard" is a wrong claim.
  const MARK = new Set(
    "und mit für endet heute ein eine einen der die das ist wir unser unsere nicht auch bei oder et avec pour nous notre les des est con para nuestro los las una por jeden jede frisches frische frisch ruhiger ruhige ruhiges morgen".split(
      " ",
    ),
  );
  const hits = new Set((brief.toLowerCase().match(/[\p{L}]+/gu) ?? []).filter((w) => MARK.has(w)));
  const toks = brief.toLowerCase().match(/[\p{L}]+/gu) ?? [];
  const EN = new Set(
    "the a an for my our with and to of in on is are your it this that about make film video promo ad end ends second seconds calm warm fast new shop show".split(
      " ",
    ),
  );
  const enHits = toks.filter((w) => EN.has(w)).length;
  const language: "en" | "other" =
    hits.size >= 2 || (hits.size >= 1 && toks.length >= 4 && enHits === 0) ? "other" : "en";
  if (language === "other") {
    return {
      brand: null,
      subject: null,
      subjectStrong: false,
      tone: [],
      duration,
      ending: null,
      features: [],
      problem: null,
      aspectHint,
      nounHits: [],
      style: null,
      styleWhy: "Takt reads English only for now, so it did not guess at your words",
      styleHit: null,
      confidence: "low",
      words: [],
      phrases: [],
      casing: {},
      offers: [],
      language,
    } as unknown as Understanding;
  }
  const ACTION = new Set(
    "pour pours grind grinds toast toasts brew brews bake bakes cook cooks slice slices mix mixes stir stirs serve serves pack packs wrap wraps fill fills steam steams roast roasts sip sips taste tastes spread spreads chop chops drink eat fry grill pull pulls open opens unbox unboxes assemble assembles plate plates squeeze squeezes".split(
      " ",
    ),
  );
  const unused = brief
    .split(/[,;:.!\n]+|\s+(?:and|then)\s+/i)
    .map((c) => c.trim().replace(/^(?:and|then|we|i|to)\s+/i, ""))
    .filter((c) => {
      const f = c.split(/\s+/)[0]?.toLowerCase();
      return !!f && ACTION.has(f) && c.split(/\s+/).length >= 2;
    })
    .slice(0, 4);
  return {
    unused,
    language,
    brand,
    subject,
    subjectStrong,
    tone,
    duration,
    ending,
    features: features.slice(0, 5),
    featureVerbs: featureVerbs.slice(0, 5),
    problem,
    aspectHint,
    nounHits,
    style,
    styleWhy,
    styleHit,
    confidence,
    words: content.slice(0, 12),
    phrases: phrases.slice(0, 8),
    casing,
    offers: (brief.match(/\b\d[\d,.]*(?:%(?: off)?|x)(?![\p{L}])/giu) ?? []).slice(0, 2),
  };
}

export function readback(u: Understanding): string {
  if (u.language === "other")
    return "a description in another language. Takt reads English only for now, so it did not guess at your words. Type your business name and closing line in the fields below";
  // A clean fact list. Every item is the user's own words, never a rebuilt phrase.
  const parts: string[] = [];
  const orig = (t: string) =>
    t
      .split(/(\s+|-)/)
      .map((w) => u.casing?.[w.toLowerCase()] ?? w)
      .join("");
  if (u.brand) parts.push(u.brand);
  if (u.subject && u.subjectStrong) parts.push(orig(u.subject.replace(/-/g, " ")));
  // The descriptor the film shows ("fashion sale") is read back too, so the heard line matches the scenes.
  if (u.brand && !(u.subject && u.subjectStrong) && u.phrases?.[0]) {
    const READ_STOP = new Set([
      ...NAME_CUT,
      "introducing",
      "meet",
      "presenting",
      "announcing",
      "launching",
      "unveiling",
      "welcome",
      "say",
      "hello",
      "hi",
      "to",
      "called",
      "named",
      "name",
      "by",
      "from",
      "for",
      "shop",
      "store",
      "business",
      "company",
      "brand",
    ]);
    const left = u.phrases[0]
      .toLowerCase()
      .split(u.brand.toLowerCase())
      .join(" ")
      .split(/\s+/)
      .filter((w) => w && !READ_STOP.has(w) && !GENERIC_NAME.has(w))
      .join(" ");
    if (left) parts.push(orig(left));
  }
  for (const o of u.offers ?? []) parts.push(o);
  for (const t of u.tone.slice(0, 2)) parts.push(t);
  if (u.duration) parts.push(`${u.duration}s`);
  if (u.aspectHint === "9:16") parts.push("vertical");
  if (u.features.length) {
    const verb = u.featureVerbs?.[0] ?? "with";
    const same = (u.featureVerbs ?? []).slice(0, 2).every((v) => v === verb);
    parts.push(
      `${verb === "with" ? "" : verb + " "}${orig(
        u.features
          .slice(0, 2)
          .join(same ? " and " : ", ")
          .toLowerCase(),
      )}`,
    );
  }
  if (!parts.length && u.phrases?.[0]) parts.push(orig(u.phrases[0]));
  if (u.ending) parts.push(u.ending === LOGO_PLACEHOLDER ? "ends on your logo" : `ends with ${u.ending}`);
  let line = parts.join(", ");
  if (u.unused?.length) line += `${line ? ". " : ""}I did not plan scenes for: ${u.unused.join(", ")}`;
  return line;
}

export function makeHeard(u: Understanding, aspect: Aspect): Heard {
  return {
    brand: u.brand,
    subject: u.subject,
    tone: u.tone,
    duration: u.duration,
    ending: u.ending,
    features: u.features,
    aspectHint: u.aspectHint ?? (aspect !== "16:9" ? aspect : null),
    styleWhy: u.styleWhy,
    style: u.style,
    confidence: u.confidence,
    line: readback(u),
  };
}
