import os from "os";
import nodePath from "path";
import nodeFs from "fs";
const tmp = (name) => {
  const d = nodePath.join(os.tmpdir(), "takt-e2e", name);
  nodeFs.mkdirSync(d, { recursive: true });
  return d;
};
import puppeteer from "puppeteer-core";
const BASE = process.env.URL || "http://localhost:5173";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox"],
});
const page = await b.newPage();
let fail = 0;
const check = (n, ok, d) => {
  console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : ""));
  if (!ok) fail++;
};
const clickText = (re) =>
  page.evaluate((s) => {
    const el = [...document.querySelectorAll("button")].find((x) => new RegExp(s, "i").test(x.textContent));
    el?.click();
    return !!el;
  }, re.source);
const typeBrief = (t) =>
  page.evaluate((t) => {
    const ta = document.querySelector("textarea");
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(ta, t);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }, t);
const lastPlan = async () =>
  (await page.evaluate(() => JSON.parse(localStorage.getItem("takt.projects.v1") ?? "[]")))[0]?.plan;
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem("takt.flags.v1", JSON.stringify({ onboarded: true }));
});
await page.reload({ waitUntil: "networkidle0" });
await sleep(500);
const run = async (t) => {
  await page.evaluate(() => {
    [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click();
  });
  await sleep(500);
  await typeBrief(t);
  await clickText(/make my video/i);
  await sleep(1000);
  const p = await lastPlan();
  const cards = p.scenes.filter((s) => s.kind === "wordCard" || s.kind === "endCard").map((s) => s.words.join(" "));
  const fields = await page.evaluate(() =>
    [...document.querySelectorAll("input")].map((i) => i.value + "|" + i.placeholder).join(" ; "),
  );
  return { p, cards, all: cards.join(" / "), fields };
};
const BAD =
  /^(Funny|App Types Then|Store Weekend|Blumen Margit Flower|App Where|Types Then|Called|We Have|Customers)$/i;
let r = await run("a funny video");
check("'Funny' not guessed", !r.cards.some((c) => BAD.test(c)) && !r.p.name, r.all);
r = await run("an app promo where the title types on then erases");
check(
  "no 'App Types Then' / junk cards",
  !r.cards.some((c) => BAD.test(c)) && !/types then|app where/i.test(r.all),
  r.all,
);
r = await run("a video for my store this weekend, weekend sale");
check("no 'Store Weekend' name", !r.cards.some((c) => /store weekend/i.test(c)) && !r.p.name, r.all);
r = await run("Blumen Margit flower shop needs a 15 second reel");
check(
  "'Blumen Margit' found (word-order variant)",
  r.p.name === "Blumen Margit" && !r.cards.some((c) => /flower/i.test(c)),
  r.p.name + " | " + r.all,
);
r = await run("a promo for Blumen Margit flower shop");
check(
  "'Blumen Margit' found (for-clause)",
  r.p.name === "Blumen Margit" && !r.cards.some((c) => /flower/i.test(c)),
  r.p.name + " | " + r.all,
);
r = await run("a promo for my bakery, 1,200 customers and counting");
check(
  "'1,200 customers' kept in the film (stat card or its own line)",
  r.p.scenes.some((s) => s.words.some((w) => /1,200 customers/i.test(w)) || /1,200 customers/i.test(s.vo || "")),
  r.all,
);
check(
  "'Customers' not a stretched word card",
  !r.p.scenes.some((s) => s.flags?.wordPerform && s.words.some((w) => /^customers$/i.test(w))),
  r.all,
);
r = await run("we have 1,200 customers, show the numbers");
check(
  "stat card present, no lone 'Customers' card",
  r.p.scenes.some((s) => s.words.some((w) => /1,200 customers/i.test(w))) &&
    !r.cards.some((c) => /^customers$/i.test(c)),
  r.all,
);
r = await run("a video for Aurel's app, ends on Aurel");
check(
  "name field strips the possessive",
  r.fields.includes("Aurel|") && !/Aurel's\|/.test(r.fields),
  r.fields.slice(0, 120),
);
const side = await page.evaluate(() => document.querySelector("aside")?.innerText ?? "");
for (const t of [
  "a funny video",
  "an app promo where the title types on then erases",
  "a video for my store this weekend, weekend sale",
])
  await run(t);
const side2 = await page.evaluate(() => document.querySelector("aside")?.innerText ?? "");
check(
  "project list uses no guessed names",
  !/Funny|App Where|Store Weekend|Types Then|Untitled project \| Project/i.test(side2),
  side2.replace(/\n/g, " | ").slice(0, 200),
);
// obsolete (tour no longer auto-opens) // tour at 390
// obsolete (tour no longer auto-opens) await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
// obsolete (tour no longer auto-opens) await page.evaluate(() => { localStorage.clear(); }); await page.reload({ waitUntil: "networkidle0" }); await sleep(500);
// obsolete (tour no longer auto-opens) await page.evaluate(() => { [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "New")?.click(); }); await sleep(1000);
// obsolete (tour no longer auto-opens) const m = await page.evaluate(() => { const ring = document.querySelector(".pointer-events-none.fixed .ring-2").getBoundingClientRect(); const h = [...document.querySelectorAll("h2")].find(e => /Your media/.test(e.textContent)).getBoundingClientRect(); const bar = document.querySelector("main > .sticky").getBoundingClientRect(); return { ringTop: ring.top, hTop: h.top, hBottom: h.bottom, barBottom: bar.bottom }; });
// obsolete (tour no longer auto-opens) check("tour step 1: heading fully below the header", m.hTop >= m.barBottom + 8, JSON.stringify(m));
// obsolete (tour no longer auto-opens) check("tour step 1: ring clear of heading (not touching its bottom edge)", m.ringTop < m.hTop - 4, JSON.stringify(m));
await page.screenshot({ path: tmp("ck") + "/final-tour-step1.png" });
await b.close();
console.log(fail ? `${fail} FAILED` : "ALL PASS");
process.exit(fail ? 1 : 0);
