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
const OUT = tmp("st1");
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
const typeBrief = async (t) =>
  page.evaluate((t) => {
    const ta = document.querySelector('[aria-label="Describe your film"], [name="brief"]');
    const set = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
    set.call(ta, t);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }, t);
const plans = () =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("takt.projects.v1") ?? "[]")
      .map((p) => p.plan)
      .filter(Boolean),
  );
const lastPlan = async () => (await plans())[0]; // projects store newest-first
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

// --- minor B-R1: honest guessed name (field == cards == rationale)
await typeBrief("make me a promo video about handmade candles");
await clickText(/make my video/i);
await sleep(1200);
const hn = await page.evaluate(() => ({
  val: document.querySelector("#brand-name")?.value ?? "",
  body: (document.querySelectorAll("details").forEach((d) => (d.open = true)), document.body.innerText),
}));
const hnPlan = await lastPlan();
check("no name guessed from lowercase words: field stays empty", hn.val === "", `field='${hn.val}'`);
check("guessed name disclosed in plain language", /No business name in your description/.test(hn.body));
check("heard card carries no invented name", !hnPlan?.heard?.brand, hnPlan?.heard?.brand);
await page.screenshot({ path: `${OUT}/s1-honest-name.png` });

// --- stage1: regime mixing (D1 3.6)
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click();
});
await sleep(600);
await typeBrief("fast promo for the launch, show stats and numbers and performance, 2x faster");
await clickText(/make my video/i);
await sleep(1200);
const mixPlan = await lastPlan();
check(
  "regime mixing rationale disclosed",
  (mixPlan?.rationale ?? []).some((r) => /Mixed in a/i.test(r)),
  JSON.stringify((mixPlan?.rationale ?? []).filter((r) => /Mixed/i.test(r))),
);
check(
  "regime mixing advanced cite",
  (mixPlan?.advanced ?? []).some((a) => /Mixed styles/i.test(a)),
);
check(
  "mixing kept the energetic frame",
  mixPlan?.regime === "spec-slam" || mixPlan?.regime === "word-volley",
  mixPlan?.regime,
);

// --- stage1: R-END-03 erase gag (playful brief)
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click();
});
await sleep(600);
await typeBrief("a colorful video for a kids drawing game");
await clickText(/make my video/i);
await sleep(1200);
const gagPlan = await lastPlan();
const gagScene = gagPlan?.scenes?.find((s) => s.flags?.eraseGag);
check("erase-gag card in playful plan", !!gagScene, gagScene?.words?.join(" "));
// the technical note (with the gag description) shows behind Advanced details
await page.evaluate(() => {
  const c = [...document.querySelectorAll("input[type=checkbox]")].find((x) =>
    x.parentElement?.textContent?.includes("Show technical notes"),
  );
  if (c && !c.checked) c.click();
});
await sleep(400);
const gagDom = await page.evaluate(
  () => (document.querySelectorAll("details").forEach((d) => (d.open = true)), document.body.innerText),
);
check("erase gag intent visible", /wiped away|types on/i.test(gagDom));

// --- stage1: R-AUD-02 onset lock (upload real bed)
const input = await page.$("input[type=file]");
await input.uploadFile(new URL("../fixtures/out/bed.mp3", import.meta.url).pathname);
await sleep(1500);
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => /re-plan|make my video/i.test(x.textContent))?.click();
});
await sleep(2500);
let ol = null;
for (let i = 0; i < 10; i++) {
  const pl = await lastPlan();
  if (pl?.onsetLock) {
    ol = pl.onsetLock;
    break;
  }
  await sleep(700);
}
check("onset lock ran on the bed", !!ol && ol.locked > 0, JSON.stringify(ol));
const olPlan = await lastPlan();
check(
  "onset lock disclosed in advanced",
  (olPlan?.advanced ?? []).some((a) => /Music timing: [1-9]/.test(a)),
  (olPlan?.advanced ?? []).find((a) => /Music timing/.test(a)),
);
// disclosure visible in the UI behind Advanced details
await page.evaluate(() => {
  const c = [...document.querySelectorAll("input[type=checkbox]")].find((x) =>
    x.parentElement?.textContent?.includes("Show technical notes"),
  );
  if (c && !c.checked) c.click();
});
await sleep(400);
check(
  "advanced details show onset lock line",
  /Music timing/.test(
    await page.evaluate(
      () => (document.querySelectorAll("details").forEach((d) => (d.open = true)), document.body.innerText),
    ),
  ),
);
await page.screenshot({ path: `${OUT}/s1-onset-lock.png` });

// --- stage1: R-UI-02 isolated UI on black (landscape screenshot asset)
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click();
});
await sleep(600);
const input2 = await page.$("input[type=file]");
await input2.uploadFile(new URL("../fixtures/out/shot1.jpg", import.meta.url).pathname);
await sleep(1200);
await typeBrief("a demo video for my SaaS dashboard app");
await clickText(/make my video/i);
await sleep(1200);
const uiPlan = await lastPlan();
const uiScene = uiPlan?.scenes?.find((s) => s.flags?.uiOnBlack);
check("UI-on-black scene flagged for screenshot asset", !!uiScene, uiScene?.intent);
check("regime is app walkthrough", uiPlan?.regime === "screen-bridge", uiPlan?.regime);

// --- minor A-R2-N3: template-started project hooks carry the template's full name
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Home")?.click();
});
await sleep(700);
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => /^Styles$/.test(x.textContent.trim()))?.click();
});
await sleep(900);
await page.evaluate(() => {
  [...document.querySelectorAll("main button")].find((x) => /Fast punchy promo/.test(x.textContent))?.click();
});
await sleep(1000);
const tplPlan = await lastPlan();
const hookWords = (tplPlan?.scenes ?? [])
  .filter((s) => s.kind === "wordCard")
  .slice(0, 3)
  .map((s) => s.words.join(" "))
  .join(" | ");
check("template hooks use the template name words", /Fast|Punchy|Promo/i.test(hookWords), hookWords);
check("template project name is the template", tplPlan?.name === "Fast punchy promo", tplPlan?.name);
await page.screenshot({ path: `${OUT}/s1-template-hooks.png` });

// --- minor B-R2: mobile tour ring clears the top bars
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Home")?.click();
});
await sleep(600);
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click();
});
await sleep(800);
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.title === "Replay the quick tour")?.click();
});
await sleep(900);
const ringCheck = await page.evaluate(() => {
  const ring = document.querySelector(".pointer-events-none.fixed .ring-2");
  if (!ring) return { ring: null };
  const r = ring.getBoundingClientRect();
  const bars = [...document.querySelectorAll("header, nav, [role=navigation]")]
    .map((e) => e.getBoundingClientRect())
    .filter((x) => x.height > 0);
  const heads = [...document.querySelectorAll("h1,h2,h3")]
    .map((e) => e.getBoundingClientRect())
    .filter((x) => x.height > 0 && x.top < 400);
  // the ring stroke + offset extend ~4px beyond its box
  const hit = (x) =>
    r.top - 4 < x.bottom &&
    r.bottom + 4 > x.top &&
    r.left < x.right &&
    r.right > x.left &&
    !(r.top - 4 <= x.top && r.bottom + 4 >= x.bottom);
  const overlap =
    bars.some((x) => r.top < x.bottom && r.bottom > x.top && r.left < x.right && r.right > x.left) || heads.some(hit);
  return { ring: { top: r.top, bottom: r.bottom }, bars: bars.map((x) => ({ top: x.top, bottom: x.bottom })), overlap };
});
check(
  "mobile tour ring does not overlap nav/tool bars",
  !!ringCheck.ring && !ringCheck.overlap,
  JSON.stringify(ringCheck),
);
await page.screenshot({ path: `${OUT}/s1-mobile-tour.png` });

console.log(errors.length ? "PAGE ERRORS: " + errors.join(" || ") : "no page errors");
console.log(fail ? `FAILURES: ${fail}` : "ALL PASS");
await b.close();
process.exit(fail ? 1 : 0);
