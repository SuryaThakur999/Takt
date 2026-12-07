// Script writer support: spoken lines are written from the brief's own
// facts only, then passed through a humanizer pass that strips stock AI phrasing.
// Nothing is invented: a line that needs a fact the brief does not have gets a
// [NEED: ...] placeholder the user can fill in the Editor.

// Stock AI words and inflations Each maps
// to a plain replacement; an empty replacement drops the word.
const BANNED: [RegExp, string][] = [
  [/\bdelve\b/gi, ""],
  [/\bcrucial(ly)?\b/gi, ""],
  [/\bpivotal\b/gi, ""],
  [/\bvibrant\b/gi, ""],
  [/\bleverage\b/gi, "use"],
  [/\bstreamline\b/gi, "simplify"],
  [/\bholistic\b/gi, ""],
  [/\bnuanced\b/gi, ""],
  [/\bcomprehensive\b/gi, "full"],
  [/\brobust\b/gi, ""],
  [/\bseamless(ly)?\b/gi, "smooth"],
  [/\bfoster\b/gi, "build"],
  [/\bempower(s|ing|ed)?\b/gi, "help"],
  [/\belevate(s|d)?\b/gi, "raise"],
  [/\bunderscore(s|d)?\b/gi, ""],
  [/\bgarner(s|ed)?\b/gi, "get"],
  [/\bintricate\b/gi, "detailed"],
  [/\bshowcase(s|d|ing)?\b/gi, "show"],
  [/\bgroundbreaking\b/gi, ""],
  [/\brenowned\b/gi, ""],
  [/\bprofound\b/gi, ""],
  [/\bboasts?\b/gi, "has"],
  [/\bunlock(s|ed|ing)?\b/gi, "open"],
  [/\bgame[- ]changer\b/gi, ""],
  [/\bcutting[- ]edge\b/gi, "new"],
  [/\bstunning\b/gi, ""],
  [/\bamazing\b/gi, ""],
  [/\bincredible\b/gi, ""],
  [/\brevolutionary\b/gi, ""],
  [/\bultimate\b/gi, ""],
  [/\bbest[- ]in[- ]class\b/gi, ""],
];

// Humanizer pass: strip stock words and the strongest structural tells, keep every fact.
export function deAI(input: string): { text: string; removed: number } {
  let text = input;
  let removed = 0;
  // §1: "not just X, but Y" -> "X and Y" reads as staging; keep the plain claim.
  const notJust = /\bnot just\b/gi;
  if (notJust.test(text)) {
    removed++;
    text = text.replace(notJust, "");
  }
  for (const [re, rep] of BANNED) {
    if (re.test(text)) {
      removed++;
      text = text.replace(re, rep);
    }
    re.lastIndex = 0;
  }
  text = text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/—|--/g, ", ")
    .trim();
  return { text, removed };
}

export const NEED = (what: string) => `[NEED: ${what}]`;

// User-visible text never carries internal rule codes, frame numbers or product names.
// Source strings keep their research cites for maintainers; this pass turns them into
// plain sentences at the output boundary.
const PRODUCT =
  "(?:iPad(?: Air| mini)?|iPhone(?: 17e| 18 Pro| Duo| Air)?|MacBook(?: Air| Neo)?|Mac(?: mini| Studio)?|AirPods|HomeView|Apple|Neo)";
export function plainify(input: string): string {
  let t = input;
  // parenthetical cites: (T5), (R-TR-05, ...), (17e LONG), (D1 3.6: ...), (f730)
  t = t.replace(
    /\s*\((?:[^()]*?(?:\bT\d{1,2}\b|\bR-[A-Z]{2,3}-\d+|\bCE-\d+|\bD1\b|\bf\d{3,}|\b17e\b|iPad|iPhone|MacBook|Mac |AirPods|HomeView|Neo\b|frame-grid|Digest)[^()]*)\)/g,
    "",
  );
  t = t.replace(new RegExp(`\\b${PRODUCT}\\b(?:\\s*\\(T\\d+\\))?:?\\s*`, "g"), "");
  t = t.replace(/\b(?:R-[A-Z]{2,3}-\d+|CE-\d+|P-\d+)\b[,;]?\s*/g, "");
  t = t.replace(/\bf\d{3,}(?:\/\d+)*\b[,;]?\s*/g, "");
  t = t.replace(/\bD1 \d(?:\.\d)?(?: sec\.?\d+)?:?\s*/g, "");
  t = t.replace(/\b(?:frame-grid|digest)\b[^.;,]*/gi, "");
  t = t
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/([,;])\s*([,.;:])/g, "$2")
    .replace(/\(\s*\)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[\s,;:.-]+/, "")
    .trim();
  return t;
}
