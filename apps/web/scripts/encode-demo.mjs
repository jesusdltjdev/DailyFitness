// Turns the Playwright recording (record-demo.spec.ts) into the README assets.
// Usage: FFMPEG=<path to ffmpeg> node scripts/encode-demo.mjs <video.webm> <stills dir> <out dir>
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const [video, stillsDir, outDir] = process.argv.slice(2);
if (!video || !stillsDir || !outDir) {
  console.error("usage: node scripts/encode-demo.mjs <video.webm> <stills dir> <out dir>");
  process.exit(2);
}
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
const run = (...args) => execFileSync(ffmpeg, ["-y", "-loglevel", "error", ...args]);

mkdirSync(outDir, { recursive: true });
// Animated WebP (README): 10 fps, 360 px wide, looping.
run(
  "-i",
  video,
  "-vf",
  "fps=10,scale=360:-1:flags=lanczos",
  "-c:v",
  "libwebp_anim",
  "-quality",
  "70",
  "-compression_level",
  "6",
  "-loop",
  "0",
  join(outDir, "demo-movil.webp"),
);
// MP4 (full resolution, H.264, no audio).
run(
  "-i",
  video,
  "-c:v",
  "libx264",
  "-crf",
  "28",
  "-preset",
  "slow",
  "-pix_fmt",
  "yuv420p",
  "-movflags",
  "+faststart",
  "-an",
  join(outDir, "demo-movil.mp4"),
);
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
