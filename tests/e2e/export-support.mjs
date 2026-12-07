import os from "os";
import nodePath from "path";
import nodeFs from "fs";
const tmp = (name) => {
  const d = nodePath.join(os.tmpdir(), "takt-e2e", name);
  nodeFs.mkdirSync(d, { recursive: true });
  return d;
};
import puppeteer from "puppeteer-core";
const BASE = process.env.URL || "http://localhost:5173/";
const OUT = process.env.OUT || tmp("ec");
import fs from "fs";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0;
const check = (n, ok, d) => {
  console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : ""));
  if (!ok) fail++;
};
const NOTE = /Export needs a recent browser/;
async function run(label, strip) {
  const b = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox"],
  });
  const page = await b.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message.slice(0, 100)));
  if (strip)
    await page.evaluateOnNewDocument(() => {
      delete window.VideoEncoder;
    });
  await page.goto(BASE, { waitUntil: "networkidle0" });
  await page.evaluate(() => localStorage.setItem("takt.flags.v1", JSON.stringify({ onboarded: true })));
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(500);
  await page.evaluate(() =>
    [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click(),
  );
  await sleep(500);
  await page.type("textarea", "A calm film for Blue Door Coffee Roasters, 15 seconds");
  await page.evaluate(() =>
    [...document.querySelectorAll("button")].find((x) => /make my video/i.test(x.textContent))?.click(),
  );
  await sleep(1500);
  const before = await page.evaluate(() => document.body.innerText);
  await page.evaluate(() =>
    [...document.querySelectorAll("button")].find((x) => /Export MP4/.test(x.textContent))?.click(),
  );
  await sleep(1500);
  const after = await page.evaluate(() => document.body.innerText);
  await page.screenshot({ path: `${OUT}/${label}.png` });
  await b.close();
  return { before, after, errs };
}
const ok = await run("supported", false);
check("supported browser: no unsupported note", !NOTE.test(ok.before));
const no = await run("no-videoencoder", true);
check("browser without VideoEncoder: honest note is shown in the editor", NOTE.test(no.before));
check(
  "browser without VideoEncoder: Export does not start (no progress, no film-ready banner)",
  !/Exporting \d+%/.test(no.after) && !/Your film is ready/.test(no.after),
);
check("no page errors in either run", ok.errs.length + no.errs.length === 0, [...ok.errs, ...no.errs].join("; "));
console.log(fail ? `${fail} FAILED` : "ALL PASS");
process.exit(fail ? 1 : 0);
