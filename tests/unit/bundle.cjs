// Bundles one source module for Node with esbuild, so unit tests always run against the current source.
const path = require("path");
const os = require("os");
const fs = require("fs");
const { buildSync } = require("esbuild");

const root = path.join(__dirname, "..", "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "takt-unit-"));

function bundle(srcRelative) {
  const outfile = path.join(outDir, srcRelative.replace(/[\\/]/g, "_") + ".cjs");
  buildSync({
    entryPoints: [path.join(root, "src", srcRelative)],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile,
    logLevel: "error",
  });
  return require(outfile);
}

module.exports = { bundle, root };
