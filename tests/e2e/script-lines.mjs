import os from "os";
import nodePath from "path";
import nodeFs from "fs";
const tmp = (name) => {
  const d = nodePath.join(os.tmpdir(), "takt-e2e", name);
  nodeFs.mkdirSync(d, { recursive: true });
  return d;
};
import puppeteer from "puppeteer-core";
import fs from "fs";
const BASE = process.env.URL || "http://localhost:5173";
const OUT = tmp("st2");
fs.mkdirSync(OUT, { recursive: true });
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox"],
});
const page = await b.newPage();
let fail = 0;
const check = (name, ok, detail) => {
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? ` :: ${detail}` : ""));
  if (!ok) fail++;
};
const clickText = (re) =>
  page.evaluate((src) => {
    const r = new RegExp(src, "i");
    const el = [...document.querySelectorAll("button")].find((x) => r.test(x.textContent));
    el?.click();
    return !!el;
  }, re.source);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastPlan = async () =>
  (await page.evaluate(() => JSON.parse(localStorage.getItem("takt.projects.v1") ?? "[]")))[0]?.plan;
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));

await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await page.goto(BASE, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem("takt.flags.v1", JSON.stringify({ onboarded: true }));
});
await page.reload({ waitUntil: "networkidle0" });
await sleep(400);

// plan with real facts
await page.evaluate(() => {
  const ta = document.querySelector("textarea");
  const set = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
  set.call(ta, "fast cuts promo for my gym Iron Paradise, show the equipment, ends with join now");
  ta.dispatchEvent(new Event("input", { bubbles: true }));
});
await clickText(/make my video/i);
await sleep(1200);

const plan = await lastPlan();
check(
  "every scene carries a script line field",
  plan.scenes.every((s) => typeof s.vo === "string"),
);
check("hook words spoken from brand", plan.scenes[0].vo.includes("Iron"), plan.scenes[0].vo);
check(
  "end card says name + call to action",
  /Iron Paradise\. Join now\./.test(plan.scenes.at(-1).vo),
  plan.scenes.at(-1).vo,
);
check(
  "no invented claims in any line",
  plan.scenes.every((s) => !/best|amazing|stunning|#1|world/i.test(s.vo)),
);
check(
  "script note disclosed in advanced",
  plan.advanced.some((a) => a.startsWith("Voiceover script:") && /not in the exported film/.test(a)),
);
check(
  "lever disclosure names real facts only",
  plan.advanced.some((a) => /^Wording notes/.test(a)),
);

// Say inputs visible and editable; write-back lands in the plan
const voCount = await page.evaluate(() => [...document.querySelectorAll('input[aria-label$="words to say"]')].length);
check(
  "one voiceover-note input per scene in the Editor",
  voCount === plan.scenes.length,
  `${voCount}/${plan.scenes.length}`,
);
await page.evaluate(() => {
  const i = document.querySelector('input[aria-label="Scene 1 words to say"]');
  const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  set.call(i, "Iron Paradise, two floors of iron.");
  i.dispatchEvent(new Event("input", { bubbles: true }));
});
await sleep(500);
const plan2 = await lastPlan();
check(
  "edited spoken line writes back to the plan",
  plan2.scenes[0].vo === "Iron Paradise, two floors of iron.",
  plan2.scenes[0].vo,
);
check("edit did not touch the on-screen words", plan2.scenes[0].words.join(" ") === plan.scenes[0].words.join(" "));

// a brief with missing facts gets NEED placeholders, not inventions
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click();
});
await sleep(600);
await page.evaluate(() => {
  const ta = document.querySelector("textarea");
  const set = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
  set.call(ta, "make me a promo video about handmade candles");
  ta.dispatchEvent(new Event("input", { bubbles: true }));
});
await clickText(/make my video/i);
await sleep(1200);
const plan3 = await lastPlan();
const needs = plan3.scenes.filter((s) => /\[NEED:/.test(s.vo)).length;
check("missing facts become [NEED:] placeholders", needs >= 2, `${needs} placeholders`);
check(
  "placeholders visible in the Editor",
  await page.evaluate(() =>
    [...document.querySelectorAll('input[aria-label$="words to say"]')].some((i) =>
      /NEED: one short line/.test(i.value),
    ),
  ),
);
// advanced details show the script line
await page.evaluate(() => {
  const c = [...document.querySelectorAll("input[type=checkbox]")].find((x) =>
    x.parentElement?.textContent?.includes("Show technical notes"),
  );
  if (c && !c.checked) c.click();
});
await sleep(400);
check(
  "advanced details show the script note",
  /Voiceover script: one line per scene/.test(
    await page.evaluate(
      () => (document.querySelectorAll("details").forEach((d) => (d.open = true)), document.body.innerText),
    ),
  ),
);
await page.screenshot({ path: `${OUT}/s2-script-panel.png`, fullPage: false });
await page.evaluate(() => document.querySelector("main").scrollTo(0, 1200));
await sleep(300);
await page.screenshot({ path: `${OUT}/s2-script-scenes.png` });

console.log(errors.length ? "PAGE ERRORS: " + errors.join(" || ") : "no page errors");
console.log(fail ? `FAILURES: ${fail}` : "ALL PASS");
await b.close();
process.exit(fail ? 1 : 0);
