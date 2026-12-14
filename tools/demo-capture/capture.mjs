// Scripted, paced capture of the connected phone main flow (no audio, invented demo data only).
// Usage: node tools/demo-capture/capture.mjs  (env: E2E_BASE_URL, DEMO_CAPTURE_OUT)
import { createRequire } from "node:module";
import { mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const webRequire = createRequire(path.resolve(here, "../../apps/web/package.json"));
const { chromium } = webRequire("@playwright/test");

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const outDir = path.resolve(process.env.DEMO_CAPTURE_OUT ?? path.join(here, "out"));
mkdirSync(outDir, { recursive: true });

const VIEWPORT = { width: 390, height: 844 }; // iPhone 14
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const PACE = 1.2; // slow, human-like pacing
const beat = (ms = 1400) => sleep(ms * PACE);
const started = Date.now();
const mark = (name) => console.log(`${((Date.now() - started) / 1000).toFixed(0).padStart(3)} s  ${name}`);

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: VIEWPORT,
  recordVideo: { dir: outDir, size: VIEWPORT },
});
const page = await context.newPage();
const phone = page.getByTestId("phone-frame");
const click = async (locator, pause = 1300) => {
  await locator.scrollIntoViewIfNeeded();
  await locator.click();
  await beat(pause);
};
const scenario = (label) =>
  click(page.getByLabel("Selector de escenarios demo").getByRole("button", { name: label }), 1800);
const btn = (name, opts = {}) => phone.getByRole("button", { name, ...opts });
const next = btn("Continuar");

await page.goto(baseURL);
await phone.waitFor();
await beat(2500);

mark("start");
// 1. Onboarding: goal, race date, weekdays.
mark("onboarding");
await scenario(/Onboarding \(8 pasos\)/);
await click(btn("Empezar configuración"));
await click(btn(/^Running /));
await click(next);
await click(btn(/^10K /));
await click(btn(/Fecha objetivo/), 1600);
const dialog = phone.getByRole("dialog", { name: "Fecha de la carrera" });
await click(dialog.getByRole("button", { name: "Domingo, 18 abr 2027" }), 2200);
await click(dialog.getByRole("button", { name: "Guardar fecha" }));
await click(next);
await click(btn("Martes (M)"));
await click(btn("Sábado", { exact: true }));
await click(next);
for (const step of [/^Principiante /, /^0–10 km\/sem /]) {
  await click(next, 900);
  await click(btn(step), 900);
}
await click(next);

// 2. 4-week plan.
mark("plan");
await click(btn("Crear plan inicial"), 3000);
await click(btn("Ver plan"), 2000);
await click(btn(/Ver 4 sem/), 3500);
await page.getByRole("button", { name: "Reiniciar sesión" }).click();
await beat(1500);

// 3. Daily suggestion and missed-session re-placement (Elena).
mark("missed-session");
await scenario(/Elena · Sesión no realizada/);
await click(btn("Briefing de hoy"), 2200);
for (let slide = 2; slide <= 5; slide += 1) await click(btn("Siguiente"), 2200);
await beat(3000);
await click(btn("Entendido"), 2500);
await page.getByRole("button", { name: "Reiniciar sesión" }).click();
await beat(1200);

// 4. Evidence sheet (Sofía).
mark("evidence");
await scenario(/Sofía · Veto de seguridad/);
await click(btn("Briefing de hoy"), 2000);
for (let slide = 2; slide <= 5; slide += 1) await click(btn("Siguiente"), 2000);
await click(phone.getByTestId("coach-recommendation-card").getByRole("button", { name: "Ver evidencia utilizada" }), 4500);
await beat(2000);

mark("end");
const video = page.video();
await context.close();
await browser.close();
const final = path.join(outDir, "demo-capture.webm");
renameSync(await video.path(), final);
console.log(`Saved ${final}`);
