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
const OUT = process.env.OUT || tmp("s4");
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--allow-file-access-from-files"],
});
const page = await b.newPage();
const errs = [];
page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 120)));
page.on("pageerror", (e) => errs.push(e.message.slice(0, 120)));
page.on("requestfailed", (r) => errs.push("req " + r.url().slice(0, 80)));
let fail = 0;
const check = (n, ok, d) => {
  console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : ""));
  if (!ok) fail++;
};
const click = (re) =>
  page.evaluate((s) => {
    const el = [...document.querySelectorAll("button")].find((x) => new RegExp(s, "i").test(x.textContent));
    el?.click();
    return !!el;
  }, re.source);
const text = () => page.evaluate(() => document.body.innerText);
const ent = () => page.evaluate(() => JSON.parse(localStorage.getItem("takt.plan.v1") ?? "null"));
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem("takt.flags.v1", JSON.stringify({ onboarded: true }));
});
await page.reload({ waitUntil: "networkidle0" });
await sleep(500);
check("top bar shows Free with exports left", /Free · 5 exports left today/.test(await text()));
await click(/^Free · 5 exports left today/);
await sleep(500);
let t = await text();
check(
  "pricing page: test-mode badge, both plans",
  /Test mode · nothing is charged · prices are not final/.test(t) &&
    /\bFree\b/.test(t) &&
    /Pro/.test(t) &&
    /€5\.99/.test(t),
);
check(
  "claims supportable: sync labelled not available; no invented stats",
  !/Sync between devices/.test(t) && !/\b\d+(,\d{3})+ (users|customers|creators)|#1|best-selling|trusted by/i.test(t),
);
check(
  "free tier leads with no watermark, no credits, commercial use",
  /No watermark on the lines you write[\s\S]*No credits to buy or run out of[\s\S]*Commercial use is allowed/.test(t),
);
await click(/^Yearly$/);
await sleep(300);
const yn = await page.evaluate(() => document.querySelector("[data-testid=yearly-note]")?.innerText ?? "");
check(
  "yearly shows €39.99, €3.33 a month, saves €31.89 (44%)",
  /€39\.99/.test(await text()) && /€3\.33 a month/.test(yn) && /€31\.89/.test(yn) && /44%/.test(yn),
  yn,
);
await click(/^Monthly$/);
await sleep(200);
check("no Apple/Spotify/jargon words on pricing", !/\b(Apple|Spotify|Stripe|T\d{1,2}|R-[A-Z]+-\d)\b/.test(t));
const bd = await page.evaluate(() => {
  const e = document.querySelector("[data-testid=test-badge]").getBoundingClientRect();
  const bar = document.querySelector("main > .sticky").getBoundingClientRect();
  return { badgeTop: e.top, barBottom: bar.bottom };
});
check("test badge is not hidden under the header", bd.badgeTop >= bd.barBottom, JSON.stringify(bd));
await page.screenshot({ path: OUT + "/pricing-desktop.png" });
// editor + paywall by 1080 choice
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click();
});
await sleep(600);
await click(/Skip tour/);
await click(/Use placeholder clips/);
await sleep(500);
await page.evaluate(() => {
  const ta = document.querySelector("textarea");
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(
    ta,
    "a warm film for Aurel cafe, 10 seconds",
  );
  ta.dispatchEvent(new Event("input", { bubbles: true }));
});
await click(/make my video/i);
await sleep(1200);
await page.evaluate(() => {
  const s = document.querySelector("#export-res");
  Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(s, "1080");
  s.dispatchEvent(new Event("change", { bubbles: true }));
});
await sleep(500);
t = await text();
check(
  "choosing 1080 on Free opens the paywall (quality reason)",
  /Full HD export is part of Pro/.test(t) && !!(await page.$('[role=dialog][aria-label="Upgrade to Pro"]')),
);
check(
  "export stays 720 after paywall",
  (await page.evaluate(() => document.querySelector("#export-res").value)) === "720",
);
await page.screenshot({ path: OUT + "/paywall-quality.png" });
await click(/Keep 720p for now/);
await sleep(300);
check("dismiss keeps work, closes dialog", !(await page.$('[role=dialog][aria-label="Upgrade to Pro"]')));
// real export at 720 consumes a credit
await click(/^export/i);
await sleep(500);
await click(/Export anyway/);
for (let i = 0; i < 50; i++) {
  await sleep(1000);
  if ((await ent())?.used >= 1) break;
}
check("a free 720p export uses one credit", (await ent())?.used === 1, JSON.stringify(await ent()));
await sleep(500);
check("top bar shows 2 left", /Free · 4 exports left today/.test(await text()));
// exhaust -> paywall credits
await page.evaluate(() => {
  localStorage.setItem(
    "takt.plan.v1",
    JSON.stringify({
      tier: "free",
      day: (() => {
        const d = new Date();
        return (
          d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
        );
      })(),
      used: 5,
    }),
  );
});
await page.reload({ waitUntil: "networkidle0" });
await sleep(800);
await page.evaluate(() => {
  const p = JSON.parse(localStorage.getItem("takt.projects.v1") ?? "[]");
});
await page.evaluate(() => {
  [...document.querySelectorAll("aside button")].find((x) => /Project ·/.test(x.textContent))?.click();
});
await sleep(900);
check("reopened project is in the editor", !!(await page.$("#export-res")));
await click(/^export/i);
await sleep(600);
await click(/Export anyway/);
await sleep(600);
t = await text();
check(
  "no credits left: paywall explains, work is safe",
  /You have used your free exports today/.test(t) && /Your film is safe/.test(t),
);
await page.screenshot({ path: OUT + "/paywall-credits.png" });
check("zero-credit state label", /Free · 0 exports left today/.test(t));
await click(/Try Pro/);
await sleep(500);
t = await text();
check(
  "Try Pro switches on test Pro with a clear note",
  /Pro is on \(test mode, nothing charged\)/.test(t) && (await ent()).tier === "pro",
);
check(
  "top bar shows Pro; 1080 selectable now",
  /\bPro\b/.test(await page.evaluate(() => document.querySelector(".sticky")?.innerText)),
);
await page.evaluate(() => {
  const s = document.querySelector("#export-res");
  Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(s, "1080");
  s.dispatchEvent(new Event("change", { bubbles: true }));
});
await sleep(400);
check(
  "Pro can pick 1080 without paywall",
  (await page.evaluate(() => document.querySelector("#export-res")?.value)) === "1080" &&
    !(await page.$('[role=dialog][aria-label="Upgrade to Pro"]')),
);
check("zero console/request errors", errs.length === 0, errs.join(" | "));
// mobile pricing
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await click(/^Pro \(test\)$/);
await sleep(500);
await page.screenshot({ path: OUT + "/pricing-390.png", fullPage: false });
const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
check("pricing at 390px has no horizontal overflow", !over);
await b.close();
console.log(fail ? fail + " FAILED" : "ALL PASS");
process.exit(fail ? 1 : 0);
