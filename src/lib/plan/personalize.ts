import type { EditPlan } from "../types";
import type { Kit } from "../../stores/kit";
import { storyPlan } from "./story";
import { applyFacts, parseFacts } from "./review";

// Put a business name on the opener, end card and spoken line.
export function withName(pl: EditPlan, name: string): EditPlan {
  const clean = name.trim();
  if (pl.story && clean)
    return { ...storyPlan({ ...pl.story, name: clean }), id: pl.id, madeWith: pl.madeWith, facts: pl.facts };
  const words = clean ? clean.split(/\s+/) : null;
  const full = words ? words.join(" ") : "";
  // A plan made without a name has no opening name card. Typing the name adds one, so the film opens and closes on it.
  let base = pl.scenes;
  if (
    words &&
    !pl.story &&
    !pl.userName &&
    !pl.heard?.brand &&
    base.length > 1 &&
    !base.some(
      (s) => s.kind !== "endCard" && s.kind === "wordCard" && /^(meet|your name here)/i.test(s.words.join(" ")),
    ) &&
    !base.slice(0, -1).some((s) => s.words.join(" ").toLowerCase() === full.toLowerCase())
  ) {
    base = [
      {
        id: Math.random().toString(36).slice(2, 10),
        kind: "wordCard",
        assetIds: [],
        duration: 1.8,
        words: [...words],
        transitionIn: "hardCut",
        accent: "#ffffff",
        intent: "Opens on your business name",
        vo: full,
      },
      ...base,
    ];
  }
  const prev = pl.userName ?? "";
  const scenes = base.map((s) => {
    let n = s;
    if (words) {
      const oldWords = s.words.join(" ");
      if (s.kind === "endCard") n = { ...n, words };
      else if (s.kind === "wordCard" && s.words[0] === "Meet") n = { ...n, words: ["Meet", ...words] };
      else if (oldWords.toLowerCase() === "your name here" || (prev && oldWords === prev)) n = { ...n, words };
      // Typing is incremental: scenes that carry the previous text of the name follow it, including the spoken line.
      if (n.vo && /\[NEED: your business name[^\]]*\]/.test(n.vo))
        n = { ...n, vo: n.vo.replace(/\[NEED: your business name[^\]]*\]/, full) };
      else if (prev && n.vo && n.vo.startsWith(prev)) n = { ...n, vo: full + n.vo.slice(prev.length) };
      // The scene note quotes the words, so it follows the real name too.
      if (n.words !== s.words && oldWords && n.intent && n.intent.includes(`"${oldWords}"`))
        n = { ...n, intent: n.intent.split(`"${oldWords}"`).join(`"${n.words.join(" ")}"`) };
    }
    return n;
  });
  return {
    ...pl,
    name: words ? full : pl.name,
    rationale: words ? pl.rationale.filter((r) => !/No business name/i.test(r)) : pl.rationale,
    userName: words ? full : pl.userName,
    scenes,
    totalDuration: Math.round(scenes.reduce((a, x) => a + x.duration, 0) * 10) / 10,
    heard: pl.heard ? { ...pl.heard, brand: words ? full : null } : pl.heard,
  };
}

// One path for every fresh plan (first plan, chips, Re-plan, style change): the typed name, saved business,
// brand color and approved facts all carry over, so no path can drop them.
export function personalize(
  next: EditPlan,
  prev: EditPlan | null | undefined,
  kit: Kit | null,
  color?: string | null,
): EditPlan {
  let out = next;
  let kitUsed = false;
  const typed = out.heard?.brand ? undefined : prev?.userName;
  if (typed) out = withName(out, typed);
  else if (kit && !out.heard?.brand) {
    kitUsed = true;
    out = withName(out, kit.name);
    out = {
      ...out,
      scenes: out.scenes.map((s) => (s.kind === "endCard" && !s.caption && kit.line ? { ...s, caption: kit.line } : s)),
      rationale: [...out.rationale, `Used your saved business: "${kit.name}". Change the name field to use another.`],
    };
  }
  const col = color ?? prev?.brandColor ?? (kitUsed || (kit && out.heard?.brand === kit.name) ? kit?.color : undefined);
  if (col) out = { ...out, brandColor: col, scenes: out.scenes.map((sc) => ({ ...sc, accent: col })) };
  const facts = prev?.facts;
  if (facts) out = applyFacts(out, parseFacts(facts));
  return out;
}
