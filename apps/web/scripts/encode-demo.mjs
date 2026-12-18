// Turns the stills of the Playwright recording (record-demo.spec.ts) into the README WebP images.
// The short README GIF comes from the same video via record-short-gif.mjs.
// Usage: FFMPEG=<path to ffmpeg> node scripts/encode-demo.mjs <stills dir> <out dir>
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const [stillsDir, outDir] = process.argv.slice(2);
if (!stillsDir || !outDir) {
  console.error("usage: node scripts/encode-demo.mjs <stills dir> <out dir>");
  process.exit(2);
}
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
const run = (...args) => execFileSync(ffmpeg, ["-y", "-loglevel", "error", ...args]);

mkdirSync(outDir, { recursive: true });
for (const file of readdirSync(stillsDir).filter((name) => name.endsWith(".png"))) {
  run(
    "-i",
    join(stillsDir, file),
    "-vf",
    "scale=390:-1",
    join(outDir, file.replace(".png", ".webp")),
  );
}
for (const file of readdirSync(outDir)) {
  console.log(file, `${(statSync(join(outDir, file)).size / 1024).toFixed(0)} KiB`);
}
