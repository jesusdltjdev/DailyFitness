import { expect, test } from "@playwright/test";
import {
  MAIN_VIEWS,
  openView,
  selectProfile,
  stubOsmTiles,
  trackErrors,
  waitForViewReady,
} from "./helpers";

test("opens every main view on a demo profile with no page or console errors", async ({ page }) => {
  const errors = trackErrors(page);
  await stubOsmTiles(page);
  await page.goto("/");
  await expect(page.getByText(/Datos del /)).toBeVisible();

  for (const view of MAIN_VIEWS) {
    await openView(page, view.nav, view.heading);
    await waitForViewReady(page);
  }

  // Step through Daily Briefing (6 steps) and verify Coach IA renders evidence.
  await openView(page, "Daily Briefing", "Daily Briefing");
  for (let step = 1; step <= 6; step++) {
    await expect(page.getByText(`Paso ${step} de 6`)).toBeVisible();
    const advance =
      step < 6
        ? page.getByRole("button", { name: /^Siguiente:/ })
        : page.getByRole("button", { name: "Terminar e ir al resumen" });
    await advance.click();
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Resumen");

  await openView(page, "Coach IA", "Coach IA y evidencia");
  await expect(page.getByRole("region", { name: "Prescripción del Coach IA" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Métricas de hoy" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Si hoy descansas" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Evidencia utilizada" })).toBeVisible();

  errors.assertNoErrors();
});

test("demo shows no API-key entry, no Live switch, and only demo profiles", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await expect(page.getByText(/Datos del /)).toBeVisible();

  // First-visit demo notice is shown and dismissible.
  const demoNotice = page.getByRole("complementary", { name: "Aviso sobre la demo" });
  await expect(demoNotice).toBeVisible();
  await demoNotice.getByRole("button", { name: "Entendido" }).click();
  await expect(demoNotice).toHaveCount(0);

  // Profile selector exposes only demo display names, never internal ids.
  const options = await page.getByLabel("Perfil fisiológico").locator("option").allInnerTexts();
  expect(options.length).toBeGreaterThanOrEqual(3);
  expect(options).toContain("Atleta Óptimo");
  expect(options.join(" ")).not.toContain("demo-optimo");
  expect(options.join(" ")).not.toContain("personal-garmin");

  const assertNoLiveOrKeyUi = async () => {
    await expect(page.getByText("Motor Coach IA")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Live", exact: true })).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Configuración Live BYOK" })).toHaveCount(0);
    await expect(page.getByLabel(/API Key|X-LLM-API-Key/i)).toHaveCount(0);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  };

  await assertNoLiveOrKeyUi();

  await openView(page, "Coach IA", "Coach IA y evidencia");
  await assertNoLiveOrKeyUi();

  await openView(page, "Perfil y conexiones", "Perfil y conexiones");
  await waitForViewReady(page);
  await assertNoLiveOrKeyUi();
  await expect(page.getByRole("button", { name: /Sincronizar Garmin/i })).toHaveCount(0);

  errors.assertNoErrors();
});

test("basic keyboard navigation across views and evidence drawer", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await expect(page.getByText(/Datos del /)).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  const resumenButton = nav.getByRole("button", { name: "Resumen", exact: true });
  await resumenButton.focus();
  await expect(resumenButton).toBeFocused();

  // Tab to "Salud" and activate with Enter.
  await page.keyboard.press("Tab");
  const saludButton = nav.getByRole("button", { name: "Salud", exact: true });
  await expect(saludButton).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(saludButton).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Salud");

  // Tab to "Entreno" and activate with Space.
  await page.keyboard.press("Tab");
  const entrenoButton = nav.getByRole("button", { name: "Entreno", exact: true });
  await expect(entrenoButton).toBeFocused();
  await page.keyboard.press("Space");
  await expect(entrenoButton).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entrenamiento");

  // Return to Resumen via Shift+Tab twice and test Evidence Drawer keyboard open + Escape.
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(resumenButton).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Resumen");

  const evidenceTrigger = page.getByRole("button", { name: /Ver evidencia/ });
  await evidenceTrigger.focus();
  await page.keyboard.press("Enter");

  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(evidenceTrigger).toBeFocused();

  errors.assertNoErrors();
});

test.describe("phone-width pass", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("main flows render cleanly at 390px phone width without horizontal overflow", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await stubOsmTiles(page);
    await page.goto("/");

    // On phones the sidebar menu starts collapsed behind the "Menú" button.
    const menuToggle = page.getByRole("button", { name: "Menú", exact: true });
    await expect(menuToggle).toBeVisible();
    await expect(menuToggle).toHaveAttribute("aria-expanded", "false");

    await selectProfile(page, "demo-doble");

    for (const view of MAIN_VIEWS) {
      await openView(page, view.nav, view.heading);
      await expect(menuToggle).toHaveAttribute("aria-expanded", "false");
      await waitForViewReady(page);

      const overflowPx = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflowPx, `horizontal overflow on view "${view.nav}" at 390px`).toBeLessThanOrEqual(
        1,
      );
    }

    // Also verify the lazy Progresión tab at 390px width.
    await openView(page, "Entreno", "Entrenamiento");
    await page.getByRole("button", { name: "Progresión", exact: true }).click();
    await waitForViewReady(page);
    const progressionOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(progressionOverflow, "horizontal overflow on Progresión at 390px").toBeLessThanOrEqual(
      1,
    );

    errors.assertNoErrors();
  });
});
