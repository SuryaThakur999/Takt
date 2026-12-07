// Test runner. `npm test` runs the unit tests, then builds the app and runs the browser tests against dist.
// `npm run test:unit` runs only the unit tests. Browser tests need Chrome (set CHROME_PATH if it is not at
// /usr/bin/google-chrome) and ffmpeg to make the media fixtures.
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const unitOnly = process.argv.includes("--unit");
const results = [];

function run(label, command, args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: root, env: { ...process.env, ...env } });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    const timer = setTimeout(() => child.kill("SIGKILL"), 300000);
    child.on("close", (code) => {
      clearTimeout(timer);
      const lines = out.split("\n").filter(Boolean);
      const failed = lines.filter((l) => l.startsWith("FAIL"));
      const passed = lines.filter((l) => l.startsWith("PASS")).length;
      const ok = code === 0 && failed.length === 0 && passed > 0;
      results.push({ label, ok, passed, failed: failed.length });
      console.log(`${ok ? "ok  " : "FAIL"} ${label} (${passed} checks)`);
      if (!ok) console.log(failed.concat(lines.slice(-6)).join("\n"));
      resolve();
    });
  });
}

for (const f of readdirSync(join(root, "tests/unit")).filter((n) => n.endsWith(".test.cjs"))) {
  await run(`unit/${f}`, process.execPath, [join("tests/unit", f)]);
}

if (!unitOnly) {
  const build = spawnSync("npm", ["run", "build"], { cwd: root, encoding: "utf8" });
  if (build.status !== 0) {
    console.log(build.stdout, build.stderr);
    process.exit(1);
  }
  if (!existsSync(join(root, "tests/fixtures/out/bed.mp3"))) {
    spawnSync("bash", ["tests/fixtures/make.sh"], { cwd: root, stdio: "inherit" });
  }
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
  };
  const dist = join(root, "dist");
  const server = createServer((req, res) => {
    let p = normalize(decodeURIComponent((req.url ?? "/").split("?")[0]));
    if (p.endsWith("/")) p += "index.html";
    const file = join(dist, p);
    if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  for (const f of readdirSync(join(root, "tests/e2e")).filter((n) => n.endsWith(".mjs"))) {
    await run(`e2e/${f}`, process.execPath, [join("tests/e2e", f)], { URL: url });
  }
  server.close();
}

const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} suites passed`);
process.exit(bad.length ? 1 : 0);
