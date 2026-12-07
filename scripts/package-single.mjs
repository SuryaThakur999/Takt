import fs from "fs";
let h = fs.readFileSync("dist/index.html", "utf8");
for (const f of ["favicon.svg", "apple-touch-icon.png"]) {
  const p = "dist/" + f;
  const b64 = fs.readFileSync(p).toString("base64");
  const mime = f.endsWith(".svg") ? "image/svg+xml" : "image/png";
  const re = new RegExp('href="(?:\\./|/)?' + f.replace(".", "\\.") + '"');
  if (!re.test(h)) throw new Error("icon link not found: " + f);
  h = h.replace(re, `href="data:${mime};base64,${b64}"`);
}
h = h.replace(/<link rel="manifest"[^>]*>\s*/, ""); // the single file has no sibling files, so no manifest
for (const f of [
  "favicon.svg",
  "apple-touch-icon.png",
  "favicon-32.png",
  "manifest.webmanifest",
  "sw.js",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
])
  fs.rmSync("dist/" + f, { force: true });
if (/(?:href|src)="(?:\.\/|\/)[^"]+"/.test(h.replace(/<script[\s\S]*?<\/script>/g, "")))
  throw new Error("external ref remains");
fs.writeFileSync("dist/index.html", h);
console.log("single-file ok", h.length);
