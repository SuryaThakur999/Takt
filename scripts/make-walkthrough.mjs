// Captures the screenshots used in docs/walkthrough.md from the built app. Run `npm run build` first.
// Needs Chrome (CHROME_PATH) and the generated footage in examples/footage (run `npm run demos` once).
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "docs/img");
mkdirSync(out, { recursive: true });
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
const dist = join(root, "dist");
const server = createServer((req, res) => {
  let p = normalize(decodeURIComponent((req.url ?? "/").split("?")[0]));
  if (p.endsWith("/")) p += "index.html";
  const file = join(dist, p);
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const shot = (name) => page.screenshot({ path: join(out, name) });
const click = (re) =>
  page.evaluate((s) => {
    const el = [...document.querySelectorAll("button")].find((x) => new RegExp(s, "i").test(x.textContent));
    el?.click();
    return !!el;
  }, re);

await page.goto(base, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem("takt.flags.v1", JSON.stringify({ onboarded: true }));
});
await page.reload({ waitUntil: "networkidle0" });
await sleep(800);
await shot("01-home.png");
await page.evaluate(() =>
  [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click(),
);
await sleep(600);
const input = await page.$("input[type=file]");
await input.uploadFile(join(root, "examples/footage/dusk.mp4"), join(root, "examples/footage/bed.mp3"));
await sleep(1500);
await page.evaluate((t) => {
  const ta = document.querySelector("textarea");
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(ta, t);
  ta.dispatchEvent(new Event("input", { bubbles: true }));
}, "A calm film for my cafe Aurel, 15 seconds");
await sleep(500);
await shot("02-brief.png");
await click("make my video");
await sleep(2500);
await shot("03-plan.png");
await page.evaluate(() =>
  [...document.querySelectorAll("h2, h3")]
    .find((x) => x.textContent.trim() === "Scenes")
    ?.scrollIntoView({ block: "start" }),
);
await sleep(600);
await shot("04-scenes.png");
await click("^export");
await sleep(700);
if (await page.evaluate(() => !!document.querySelector('[role=dialog][aria-label="Unfinished text"]')))
  await click("Export anyway");
await sleep(2500);
await shot("05-exporting.png");
for (let i = 0; i < 90; i++) {
  if (/Your film is ready/.test(await page.evaluate(() => document.body.innerText))) break;
  await sleep(1000);
}
await sleep(800);
await shot("06-ready.png");
await browser.close();
server.close();
