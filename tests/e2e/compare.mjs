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
const OUT = process.env.OUT || tmp("s5");
import fs from "fs";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--allow-file-access-from-files"],
});
let fail = 0;
const check = (n, ok, d) => {
  console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : ""));
  if (!ok) fail++;
};
for (const [w, h] of [
  [1440, 900],
  [390, 844],
]) {
  const page = await b.newPage();
  await page.setViewport({ width: w, height: h });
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
  await page.evaluate(() => {
    const ta = document.querySelector("textarea");
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(
      ta,
      "app demo walkthrough with a before and after comparison",
    );
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")].find((x) => /make my video/i.test(x.textContent))?.click(),
  );
  await sleep(1500);
  const vals = await page.evaluate(() =>
    [...document.querySelectorAll("input,textarea")].map((i) => i.value).filter(Boolean),
  );
  const n = (re) => vals.filter((v) => re.test(v)).length;
  const caps = vals.filter((v) => /^(before|after)$/i.test(v.trim()));
  console.log(w, JSON.stringify(vals));
  check(
    `${w}: no value 'Before' repeated more than word card+1`,
    n(/^before$/i) <= 2 && n(/^after$/i) <= 2,
    JSON.stringify(caps),
  );
  check(`${w}: both Before and After present`, n(/^before$/i) >= 1 && n(/^after$/i) >= 1);
  const txt = await page.evaluate(() => document.body.innerText);
  check(
    `${w}: body text 'Before' count small`,
    (txt.match(/\bBefore\b/g) || []).length <= 4,
    String((txt.match(/\bBefore\b/g) || []).length),
  );
  await page.screenshot({ path: `${OUT}/compare-${w}.png` });
  await page.close();
}
await b.close();
console.log(fail ? fail + " FAILED" : "ALL PASS");
process.exit(fail ? 1 : 0);
