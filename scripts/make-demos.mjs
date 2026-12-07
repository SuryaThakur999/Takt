// Makes the demo films in examples/. Builds nothing: run `npm run build` first.
// Footage is generated with ffmpeg (abstract colour fields), so the demos show Takt's planning, text and
// timing, not real camera work. Needs Chrome (CHROME_PATH) and ffmpeg.
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const root = fileURLToPath(new URL("..", import.meta.url));
const footage = join(root, "examples/footage");
const films = join(root, "examples/films");
mkdirSync(footage, { recursive: true });
mkdirSync(films, { recursive: true });

const sources = {
  "ink.mp4": "gradients=s=1920x1080:r=30:d=12:speed=0.012:c0=0x0b1d3a:c1=0xe8a33d:c2=0x1b6b5a:c3=0x120f1f:nb_colors=4",
  "dusk.mp4": "gradients=s=1920x1080:r=30:d=12:speed=0.02:type=radial:c0=0xff7a59:c1=0x2a1b4d:c2=0x0d1b2a:nb_colors=3",
  "mint.mp4": "gradients=s=1920x1080:r=30:d=12:speed=0.015:type=spiral:c0=0xd8f3dc:c1=0x1b4332:c2=0x95d5b2:nb_colors=3",
};
for (const [name, src] of Object.entries(sources)) {
  if (existsSync(join(footage, name))) continue;
  const r = spawnSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    src,
    "-pix_fmt",
    "yuv420p",
    "-c:v",
    "libx264",
    "-crf",
    "16",
    join(footage, name),
  ]);
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${name}`);
}
if (!existsSync(join(footage, "bed.mp3"))) {
  spawnSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    "aevalsrc=0.5*sin(2*PI*110*t)*exp(-3*mod(t\\,0.75))+0.25*sin(2*PI*220*t)*exp(-6*mod(t\\,0.375)):s=44100:d=30",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "192k",
    join(footage, "bed.mp3"),
  ]);
}

const briefs = [
  { file: "aurel-cafe", clip: "dusk.mp4", text: "A calm film for my cafe Aurel, 15 seconds" },
  { file: "blue-door-coffee", clip: "ink.mp4", text: "A calm film for Blue Door Coffee Roasters, 15 seconds" },
  {
    file: "mint-studio",
    clip: "mint.mp4",
    text: "A bright, energetic film for Mint Studio, a small design studio, 12 seconds",
  },
];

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
for (const b of briefs) {
  const dl = join(root, "examples/.dl-" + b.file);
  mkdirSync(dl, { recursive: true });
  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: dl });
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(base, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("takt.flags.v1", JSON.stringify({ onboarded: true }));
  });
  await page.reload({ waitUntil: "networkidle0" });
  const click = (re) =>
    page.evaluate((s) => {
      const el = [...document.querySelectorAll("button")].find((x) => new RegExp(s, "i").test(x.textContent));
      el?.click();
      return !!el;
    }, re);
  await sleep(500);
  await page.evaluate(() =>
    [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "New")?.click(),
  );
  await sleep(500);
  const input = await page.$("input[type=file]");
  await input.uploadFile(join(footage, b.clip), join(footage, "bed.mp3"));
  await sleep(1500);
  await page.evaluate((t) => {
    const ta = document.querySelector("textarea");
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(ta, t);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }, b.text);
  await click("make my video");
  await sleep(2000);
  await page.screenshot({ path: join(films, b.file + "-editor.png") });
  await click("^export");
  await sleep(600);
  if (await page.evaluate(() => !!document.querySelector('[role=dialog][aria-label="Unfinished text"]')))
    await click("Export anyway");
  let done = false;
  for (let i = 0; i < 120 && !done; i++) {
    await sleep(1000);
    done = /Your film is ready/.test(await page.evaluate(() => document.body.innerText));
  }
  if (!done) throw new Error("export did not finish for " + b.file);
  const out = readdirSync(dl).find((n) => n.endsWith(".mp4"));
  renameSync(join(dl, out), join(films, b.file + ".mp4"));
  console.log("exported", b.file);
  await page.close();
}
await browser.close();
server.close();
