import { mkdirSync } from "node:fs";
import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./fixtures";
import { openShowcase, selectTab } from "./helpers";

// Records the README demo video. Never runs in CI: it needs RECORD_DEMO=1 and
// a built web app + API on invented demo data (see docs/assets/demo/README notes in the PR).
const RECORD = process.env.RECORD_DEMO === "1";
const OUT_DIR = process.env.RECORD_DEMO_DIR ?? "test-results/demo";
const VIEWPORT = { width: 390, height: 844 };

test.skip(!RECORD, "set RECORD_DEMO=1 to record the demo video");
test.use({
  viewport: VIEWPORT,
  deviceScaleFactor: 2,
  // No timed auto-advance: the story only moves when the script taps, so two takes match.
  contextOptions: { reducedMotion: "reduce" },
  video: { mode: "on", size: VIEWPORT },
});

const beat = (page: Page, ms = 2600) => page.waitForTimeout(ms);

async function still(page: Page, name: string) {
  mkdirSync(OUT_DIR, { recursive: true });
  await page.screenshot({ path: `${OUT_DIR}/${name}.png` });
}

async function openBriefing(phone: Locator, page: Page) {
  await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
  await beat(page, 2500);
}

async function nextSlide(phone: Locator, page: Page, ms = 2600) {
  await phone.getByRole("button", { name: "Siguiente" }).click();
  await beat(page, ms);
}

// Entreno shows today's sessions as a pager: running first, gym brief card on dot 2.
async function swipeToGymSession(phone: Locator, page: Page) {
  const secondDot = phone.getByRole("button", { name: "Ir a la sesión 2 de 2" });
  await secondDot.scrollIntoViewIfNeeded();
  await beat(page, 2200);
  await secondDot.click();
  await expect(phone.getByRole("button", { name: "Empezar entrenamiento" })).toBeVisible();
  await beat(page, 3000);
  await phone.getByRole("button", { name: "Ir a la sesión 1 de 2" }).click();
  await beat(page, 1500);
}

async function assertCleanFrame(phone: Locator) {
  const text = (await phone.textContent()) ?? "";
  expect(text).not.toMatch(/error|cargando/i);
}

test("record demo: hybrid athlete briefing, evidence drawer and missed session", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const phone = await openShowcase(page);
  await expect(phone.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await beat(page, 3000);
  await assertCleanFrame(phone);
  await still(page, "01-resumen");

  // Carlos (demo-optimo): tour of the main tabs.
  for (const tab of ["Salud", "Entreno", "Nutrición", "Resumen"]) {
    await selectTab(phone, tab);
    await beat(page, 2200);
    if (tab === "Entreno") await swipeToGymSession(phone, page);
  }

  // Briefing up to the Coach slide, then the Evidence Drawer.
  await openBriefing(phone, page);
  const coachCard = phone.getByTestId("coach-recommendation-card");
  for (let tap = 0; tap < 8 && !(await coachCard.isVisible()); tap += 1) {
    await nextSlide(phone, page);
  }
  await expect(coachCard).toBeVisible();
  await beat(page, 2500);
  await coachCard.getByRole("button", { name: "Ver evidencia utilizada" }).click();
  const evidence = phone.getByRole("dialog", { name: "Evidencia utilizada" });
  await expect(evidence).toBeVisible();
  await beat(page, 4000);
  await assertCleanFrame(phone);
  await still(page, "02-evidencia");
  await evidence.getByRole("button", { name: "Cerrar", exact: true }).click();
  await beat(page, 1500);

  // Elena (demo-inicio): missed session moved to Sunday.
  await page.getByRole("button", { name: "Menú" }).click();
  await beat(page, 2000);
  await page
    .getByLabel("Selector de escenarios demo")
    .getByRole("button", { name: /Elena · Sesión no realizada/ })
    .click();
  await beat(page, 2000);
  await openBriefing(phone, page);
  const reallocated = phone.getByTestId("missed-session-reallocated");
  for (let tap = 0; tap < 8 && !(await reallocated.isVisible()); tap += 1) {
    await nextSlide(phone, page, 2200);
  }
  await expect(reallocated).toBeVisible();
  await beat(page, 4500);
  await assertCleanFrame(phone);
  await still(page, "03-sesion-no-realizada");
  await phone.getByRole("button", { name: "Entendido" }).click();
  await beat(page, 6000);
});
