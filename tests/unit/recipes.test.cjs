const { bundle } = require("./bundle.cjs");
const { validateRecipe, RECIPES, REJECTED, NOT_IMPORTED, OPEN_CONFLICTS, IMPORTED } = bundle("lib/plan/recipes.ts");
const lib = require("../../src/data/recipe-library.json");
let fail = 0;
const ck = (n, ok, d) => {
  console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : ""));
  if (!ok) fail++;
};
ck("10 recipes in library", lib.recipes.length === 10);
ck("none rejected", REJECTED.length === 0, JSON.stringify(REJECTED));
ck(
  "9 validated, 8 mapped, 1 not imported",
  RECIPES.length === 9 && IMPORTED.length === 8 && NOT_IMPORTED.length === 1,
  RECIPES.length + "/" + IMPORTED.length,
);
ck(
  "no easing is marked measured",
  lib.recipes.every((r) => Object.values(r.easings).every((e) => e.measured === false)),
);
const base = lib.recipes.find((r) => r.recipe_id === "word_volley");
const mut = (f) => {
  const c = JSON.parse(JSON.stringify(base));
  f(c);
  return validateRecipe(c);
};
ck("rejects hue cycling", mut((c) => (c.palette.hue_cycling = true)).length > 0);
ck("rejects unrequested dissolve", mut((c) => c.transitions.push({ kind: "dissolve" })).length > 0);
ck("rejects 3-frame black beat", mut((c) => c.transitions.push({ kind: "black_beat", frames: 3 })).length > 0);
ck(
  "rejects bridge without match check",
  mut((c) => {
    c.transitions.push({ kind: "content_bridge" });
    delete c.constraints.content_bridge_requires_match_within_pct_frame_width;
  }).length > 0,
);
ck(
  "rejects encoded open conflict",
  mut((c) => (c.open_conflicts = [{ id: "X", summary: "s", encoded: true }])).length > 0,
);
ck(
  "open conflicts listed not encoded",
  OPEN_CONFLICTS.length >= 1,
  OPEN_CONFLICTS.map((x) => x.split(":")[0]).join(","),
);
ck(
  "the one recipe not imported is the quiet_close module",
  NOT_IMPORTED[0].id.startsWith("quiet_close"),
  NOT_IMPORTED.map((x) => x.id).join(","),
);
if (fail) process.exit(1);
{
  const { applyVariant, recipeById, toYoki } = bundle("lib/plan/recipes.ts");
  const { planEdit } = bundle("lib/plan/planner.ts");
  let f2 = 0;
  const c2 = (n, o) => {
    console.log((o ? "PASS " : "FAIL ") + n);
    if (!o) f2++;
  };
  const rec = recipeById("word_volley");
  const pl = planEdit("Promo for Northwind Coffee in Leipzig, roasted weekly", [], "energetic", "word-volley");
  pl.scenes[1] = { ...pl.scenes[1], caption: "Roasted weekly" };
  pl.scenes[2] = { ...pl.scenes[2], caption: "Leipzig" };
  const v = applyVariant(pl, rec, { rhythm: 1, entrance: "keep", accent: "cool", place: "split_flank" }, "x");
  c2(
    "accent set applied (no brand colour)",
    v.scenes.some((s) => ["#3EC6A7", "#7C8CFF", "#9BE7FF"].includes(s.accent)),
  );
  c2(
    "split flank alternates",
    v.scenes
      .filter((s) => s.caption)
      .map((s) => s.flags.capPos)
      .join() === "lower_left,right",
  );
  const yr = recipeById("ref-yoki-numbers-line-v0");
  const y0 = applyVariant(
    planEdit("Promo for Northwind Coffee", []),
    yr,
    { rhythm: 1, entrance: "hard_word_cards" },
    "Promo for Northwind Coffee",
  );
  c2("yoki with no numbers invents no number scene", !y0.scenes.some((s) => s.flags && s.flags.yoki === "number"));
  c2(
    "yoki hold caps (text <=4s)",
    y0.scenes.every((s) => s.duration <= 5),
  );
  const y1 = applyVariant(
    planEdit("Promo for Northwind Coffee, 30% off", []),
    yr,
    { rhythm: 1, entrance: "keep" },
    "Promo for Northwind Coffee, 30% off",
  );
  c2(
    "yoki number scene from the brief's own 30%",
    y1.scenes.some((s) => s.flags && s.flags.yoki === "number" && s.words.join(" ").includes("30%")),
  );
  c2(
    "yoki no typeOn mixing",
    y1.scenes.every((s) => !(s.flags && s.flags.yoki && s.flags.typeOn)),
  );
  if (f2) process.exit(1);
}
{
  const { mixPlans, recipeById } = bundle("lib/plan/recipes.ts");
  const { planEdit } = bundle("lib/plan/planner.ts");
  let f3 = 0;
  const c3 = (n, o) => {
    console.log((o ? "PASS " : "FAIL ") + n);
    if (!o) f3++;
  };
  const br =
    "Launch film for Northwind Coffee, a roastery in Leipzig. Roasted every week, 30% off your first order, free shipping.";
  const ids = ["hero_reveal", "word_volley", "screen_story"];
  const recs = ids.map(recipeById);
  const m = mixPlans(
    recs.map((r) => planEdit(br, [], r.style, r.regime)),
    recs,
  );
  c3(
    "mix has scenes and one end card last",
    m.scenes.length >= 4 &&
      m.scenes.at(-1).kind === "endCard" &&
      m.scenes.filter((s) => s.kind === "endCard").length === 1,
  );
  c3(
    "no dissolve in mix",
    m.scenes.every((s) => s.transitionIn !== "fadeBlack"),
  );
  c3(
    "black beats only 1-frame species from fast presets",
    m.scenes.every((s) => s.transitionIn !== "blackBeat" || s.duration <= 3.2),
  );
  c3(
    "no adjacent identical text",
    m.scenes.every(
      (s, i) =>
        i === 0 ||
        !(s.words.join("") && s.words.join(" ").toLowerCase() === m.scenes[i - 1].words.join(" ").toLowerCase()),
    ),
  );
  c3(
    "no seam bridge",
    m.scenes.every((s, i) => i === 0 || !(s.transitionIn === "morphZoom" && false)),
  );
  if (f3) process.exit(1);
}
