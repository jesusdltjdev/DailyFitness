// Records the short README GIF (docs/assets/demo/demo-corto.gif): ~21 s of the phone only.
// Needs the web app (Vite dev server) and the API on invented demo data, as in
// docs/frontend/08-GRABAR_LA_DEMO.md.
// Usage: E2E_BASE_URL=<web url> FFMPEG=<path to ffmpeg> node scripts/record-short-gif.mjs [out.gif]
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
const outFile = resolve(process.argv[2] ?? "../../docs/assets/demo/demo-corto.gif");
const VIEWPORT = { width: 1600, height: 1044 };
// Frozen browser "now": the demo API's as_of day (same as e2e/fixtures.ts).
const FIXED_NOW = new Date("2026-12-05T09:00:00Z");
const GIF_WIDTH = 420;
const GIF_FPS = 12;

const videoDir = mkdtempSync(join(tmpdir(), "df-short-gif-"));
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: VIEWPORT,
  reducedMotion: "reduce",
  recordVideo: { dir: videoDir, size: VIEWPORT },
});
await context.clock.setFixedTime(FIXED_NOW);
const recordingStart = Date.now();
const page = await context.newPage();
const beat = (ms) => page.waitForTimeout(ms);

await page.goto(baseUrl);
const phone = page.getByTestId("phone-frame");
await phone.waitFor();
await beat(2500);
const box = await phone.boundingBox();
if (!box) throw new Error("phone frame has no box");
const text = (await phone.textContent()) ?? "";
if (/error|cargando/i.test(text)) throw new Error("the first frame shows an error or a spinner");
const storyStart = (Date.now() - recordingStart) / 1000;

// Carlos (demo-optimo): Resumen, briefing up to the Coach slide, Evidence drawer, Entreno.
await beat(2500);
await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
await beat(1600);
const coachCard = phone.getByTestId("coach-recommendation-card");
for (let tap = 0; tap < 8 && !(await coachCard.isVisible()); tap += 1) {
  await phone.getByRole("button", { name: "Siguiente" }).click();
  await beat(1300);
}
await beat(1800);
await coachCard.getByRole("button", { name: "Ver evidencia utilizada" }).click();
await beat(3500);
await phone
  .getByRole("dialog", { name: "Evidencia utilizada" })
  .getByRole("button", { name: "Cerrar", exact: true })
  .click();
await beat(800);
await phone.getByRole("button", { name: "Cerrar briefing" }).click();
await beat(800);
await phone
  .getByRole("tablist", { name: "Navegación principal móvil" })
  .getByRole("tab", { name: "Entreno", exact: true })
  .click();
await beat(1200);
await phone
  .getByText("Sesiones de hoy")
  .first()
  .evaluate((el) => el.scrollIntoView({ block: "start", behavior: "smooth" }));
await beat(3500);
const storyEnd = (Date.now() - recordingStart) / 1000;

await context.close();
await browser.close();

const webm = readdirSync(videoDir).find((name) => name.endsWith(".webm"));
if (!webm) throw new Error(`no .webm recording in ${videoDir}`);
const video = join(videoDir, webm);
const crop = `crop=${Math.round(box.width)}:${Math.round(box.height)}:${Math.round(box.x)}:${Math.round(box.y)}`;
const filters = [
  crop,
  "hqdn3d=3:3:6:6",
  `fps=${GIF_FPS}`,
  // Drop repeated frames, but keep one every half second so the last pause still lasts.
  `mpdecimate=max=${GIF_FPS / 2}`,
  `scale=${GIF_WIDTH}:-1:flags=lanczos`,
  "setsar=1",
  "split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
].join(",");
execFileSync(ffmpeg, [
  "-y",
  "-loglevel",
  "error",
  "-ss",
  storyStart.toFixed(2),
  "-t",
  (storyEnd - storyStart).toFixed(2),
  "-i",
  video,
  "-filter_complex",
  filters,
  "-loop",
  "0",
  outFile,
]);
rmSync(videoDir, { recursive: true, force: true });
console.log(`${outFile} (${(storyEnd - storyStart).toFixed(1)} s)`);
