const { bundle } = require("./bundle.cjs");
// Lints every draft line in the bank against the honesty rules, and checks determinism + odd names.
const S = bundle("lib/plan/story.ts");
let fail = 0;
const ck = (n, ok, d) => {
  console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : ""));
  if (!ok) fail++;
};
let n = 0,
  bad = [];
for (const [t, b] of Object.entries(S.BANK))
  for (const k of ["hook", "a", "b"]) {
    if (b[k].length !== 3) bad.push(t + k + " count");
    for (const l of b[k]) {
      n++;
      if (S.BANNED.test(l)) bad.push(l);
      if (l.split(/\s+/).length > 7) bad.push("long:" + l);
      if (/[A-Z]{3,}/.test(l)) bad.push("caps:" + l);
    }
  }
ck(`${n} bank lines clean (banned words, digits, !, caps, <=7 words)`, bad.length === 0, bad.join("|"));
let nde = 0,
  badde = [];
for (const [t, b] of Object.entries(S.BANK_DE))
  for (const k of ["hook", "a", "b"]) {
    if (b[k].length !== 3) badde.push(t + k + " count");
    for (const l of b[k]) {
      nde++;
      if (S.BANNED_DE.test(l) || S.BANNED.test(l)) badde.push(l);
      if (l.split(/\s+/).length > 7) badde.push("long:" + l);
    }
  }
ck(
  `${nde} German bank lines clean (same rules, German banned words)`,
  nde === 36 && badde.length === 0,
  badde.join("|"),
);
ck(
  "German detection: umlaut/ß/word hits, plain English stays en",
  S.detectLang("Bäckerei Müller") === "de" &&
    S.detectLang("Café Straße") === "de" &&
    S.detectLang("Lumen Roasters") === "en",
);
ck(
  "German plan uses German lines + marked draft",
  (() => {
    const p = S.storyPlan({ name: "Bäckerei Müller", type: "cafe" });
    return p.story.resolvedLang === "de" && S.BANK_DE.cafe.hook.includes(p.scenes[0].words[0]);
  })(),
);
ck(
  "manual English override beats auto",
  S.storyPlan({ name: "Bäckerei Müller", type: "cafe", lang: "en" }).story.resolvedLang === "en",
);
const names = ["Lumen", "Café Zoë & Söhne", "A", "x".repeat(80), "<b>Hi</b>", "Müller [Test] {x}", ""];
for (const nm of names)
  for (const type of ["cafe", "software", "stay", "other"]) {
    const a = S.storyPlan({ name: nm, type }),
      b = S.storyPlan({ name: nm, type });
    const txt = (p) => JSON.stringify(p.scenes.map((s) => [s.words, s.caption, s.vo]));
    if (txt(a) !== txt(b)) ck("deterministic " + nm.slice(0, 10) + type, false);
    const drafts = a.scenes.filter((s) => s.flags && s.flags.draft).flatMap((s) => s.words);
    if (drafts.some((l) => S.BANNED.test(l))) ck("draft lint " + nm, false);
    if (a.scenes.some((s) => /[<>\[\]{}]/.test(s.words.join("")) && !/NEED/.test(s.words.join(""))))
      ck("brackets stripped " + nm, false);
    if (a.scenes.length !== 7) ck("7 scenes", false);
    if (a.name && a.name.length > 80) ck("name capped", false);
  }
ck("a 70-char name is kept whole, never cut", S.storyPlan({ name: "x".repeat(70) }).name.length === 70);
ck(
  "name only appears in the name + end scenes (R7)",
  (() => {
    const p = S.storyPlan({ name: "Lumen", type: "cafe" });
    return p.scenes.filter((s) => s.words.join(" ").includes("Lumen")).length === 2;
  })(),
);
const seeds = new Set(
  [0, 1, 2, 3, 4, 5].map((sd) => S.storyPlan({ name: "Lumen", type: "cafe", seed: sd }).scenes[0].words[0]),
);
ck("Rewrite seeds give different hooks", seeds.size > 1, [...seeds].join("|"));
const r = S.rewriteDrafts(S.storyPlan({ name: "Lumen", type: "cafe", line: "My own line" }));
ck("user line survives Rewrite", r.scenes[2].words.join(" ") === "My own line");
ck(
  "no number/superlative/claim in any plan text",
  !/\d|best|only|first/i.test(
    JSON.stringify(S.storyPlan({ name: "Lumen", type: "software" }).scenes.map((s) => s.words)),
  ),
);
console.log(fail ? fail + " FAILED" : "ALL PASS");
ck(
  "German plan: scene notes and NEED text are German, NEED prefix kept",
  (() => {
    const p = S.storyPlan({ name: "Bäckerei Müller", type: "cafe", ending: "" });
    const en = /fixed list|name lands|Proof beat|Hook\.|Beat\.|closing line|quiet beat|Your own line/i;
    return (
      p.scenes.every((sc) => !en.test(sc.intent)) &&
      p.scenes.filter((sc) => /\[NEED/.test(sc.vo || "")).length === 2 &&
      p.scenes.filter((sc) => /\[NEED:/.test(sc.vo || "") && /Name|Beleg|Schritt/.test(sc.vo)).length === 2
    );
  })(),
);
ck(
  "English plan keeps English notes",
  (() => {
    const p = S.storyPlan({ name: "Lumen Roasters", type: "cafe" });
    return /fixed list/.test(p.scenes[0].intent);
  })(),
);
const M = bundle("lib/render/media.ts");
ck(
  "file name: umlaut names become a plain ASCII .mp4 name",
  M.fileSafeName("Bäckerei Sonnenschein") === "Baeckerei-Sonnenschein" &&
    M.fileSafeName("Café Größe & Söhne") === "Cafe-Groesse-Soehne" &&
    M.fileSafeName("Lumen Roasters") === "Lumen-Roasters" &&
    M.fileSafeName("???") === "takt-film",
  M.fileSafeName("Bäckerei Sonnenschein"),
);
ck(
  "German detection: ASCII spellings (Backerei, Baeckerei, Rosterei) and English stays English",
  ["Backerei Schmidt", "Baeckerei Schmidt", "Bäckerei Schmidt", "Rosterei Nord", "Blumen Margit"].every(
    (n) => S.detectLang(n) === "de",
  ) && ["Lumen Roasters", "Fur Elise Cafe", "Mule Studio", "Brau Haus"].every((n) => S.detectLang(n) === "en"),
);
ck(
  "words to say: no doubled full stop (name ends with a period)",
  ["Feingebäck.", "Feingebäck.."].every((n) => {
    const p = S.storyPlan({ name: n, type: "cafe", ending: "Mo-Fr 8-18 Uhr, www.kaffee.de" });
    return !p.scenes.some((sc) => /\.\.(?!\.)/.test(sc.vo || ""));
  }),
);
process.exit(fail ? 1 : 0);
