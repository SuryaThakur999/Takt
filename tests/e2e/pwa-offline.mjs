import puppeteer from "puppeteer-core";
const BASE = process.env.URL || "http://localhost:8099/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox"],
});
const page = await b.newPage();
const errs = [];
page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 120)));
page.on("pageerror", (e) => errs.push(e.message.slice(0, 120)));
let fail = 0;
const check = (n, ok, d) => {
  console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : ""));
  if (!ok) fail++;
};
await page.goto(BASE, { waitUntil: "networkidle0" });
await sleep(1500);
const m = await page.evaluate(async () => {
  const l = document.querySelector("link[rel=manifest]");
  const r = l ? await fetch(l.href) : null;
  const j = r ? await r.json() : null;
  return { href: l?.href, ok: r?.ok, j, sw: !!(await navigator.serviceWorker?.getRegistration()) };
});
check(
  "manifest linked and valid",
  m.ok && m.j?.display === "standalone" && m.j.icons.length >= 3,
  JSON.stringify({ href: m.href, name: m.j?.name }),
);
check(
  "icons load",
  await page.evaluate(
    async (j, base) =>
      (await Promise.all(j.icons.map((i) => fetch(new URL(i.src, base)).then((r) => r.ok)))).every(Boolean),
    m.j,
    m.href,
  ),
);
check("service worker registered", m.sw);
await sleep(1000);
await page.setOfflineMode(true);
await page.reload({ waitUntil: "load" });
await sleep(1200);
const t = await page.evaluate(() => document.body.innerText);
check("app opens offline after one visit", /Make my video/.test(t));
check(
  "zero console errors online (offline fetch errors excluded)",
  errs.filter((e) => !/net::|Failed to load resource|offline/i.test(e)).length === 0,
  errs.join("|"),
);
console.log(fail ? `${fail} FAILED` : "ALL PASS");
await b.close();
process.exit(fail ? 1 : 0);
