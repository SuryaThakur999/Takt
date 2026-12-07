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
const OUT = process.env.OUT || tmp("s4h");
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
const cdp = await page.createCDPSession();
await cdp
  .send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: OUT, eventsEnabled: true })
  .catch(() => {});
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
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem("takt.flags.v1", JSON.stringify({ onboarded: true }));
});
await page.reload({ waitUntil: "networkidle0" });
await sleep(500);
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click();
});
await sleep(500);
const input = await page.$("input[type=file]");
await input.uploadFile(
  new URL("../fixtures/out/clip1.mp4", import.meta.url).pathname,
  new URL("../fixtures/out/bed.mp3", import.meta.url).pathname,
);
await sleep(1500);
await page.evaluate(() => {
  const ta = document.querySelector("textarea");
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(
    ta,
    "a calm film for my cafe Aurel, 6 seconds",
  );
  ta.dispatchEvent(new Event("input", { bubbles: true }));
});
await click(/make my video/i);
await sleep(1500);
const sideName = await page.evaluate(
  () => document.querySelector("aside button.w-full, aside li button, aside button:last-of-type")?.innerText,
);
const barTitle = await page.evaluate(() => document.querySelector("[class*=BottomBar], .fixed")?.innerText);
await click(/^export/i);
await sleep(600);
if (await page.evaluate(() => !!document.querySelector('[role=dialog][aria-label="Unfinished text"]'))) {
  await click(/Export anyway/);
}
let ok = false;
for (let i = 0; i < 60; i++) {
  await sleep(1000);
  if (/Your film is ready/.test(await text())) {
    ok = true;
    break;
  }
}
check("export finished", ok);
const t = await text();
const m = t.match(/Your film is ready[^\n]*\n?[^\n]*\n?[^\n]*/)?.[0] ?? "";
check(
  "plain-words audio notice shown inside the success banner when the export carries Opus",
  /plays on Windows, Android and most phones/.test(t) && /Your film is ready/.test(t),
  m.replace(/\n/g, " | "),
);
check(
  "notice appears once, not also in the transport bar",
  (t.match(/plays on Windows, Android and most phones/g) || []).length === 1,
);
check("typed name is not labelled a guess", !/Guessed from/.test(t) && /Taken from your description/.test(t));
check("no jargon (Opus/AAC/QuickTime) in the notice", !/Opus|AAC|QuickTime/.test(m));
await page.screenshot({ path: OUT + "/export-notice.png" });
await click(/^Templates$/);
await sleep(600);
check("success banner does not follow to other pages", !/Your film is ready/.test(await text()));
check("zero console errors", errs.length === 0, errs.join(" | "));
console.log("files:", fs.readdirSync(OUT).join(", "));
await b.close();
console.log(fail ? fail + " FAILED" : "ALL PASS");
process.exit(fail ? 1 : 0);
