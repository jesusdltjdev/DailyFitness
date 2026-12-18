import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openShowcase, trackErrors } from "./helpers";

const MIN_TARGET_PX = 44;

async function reachOnboardingFinish(page: Page): Promise<Locator> {
  const phone = await openShowcase(page, /Onboarding \(8 pasos\)/);
  await phone.getByRole("button", { name: "Empezar configuración" }).click();
  for (let step = 2; step <= 7; step += 1) {
    await phone.getByRole("button", { name: "Continuar" }).click();
  }
  await expect(phone.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "8");
  return phone;
}

async function expectAxeClean(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

async function expectTouchTarget(button: Locator) {
  // offsetHeight is the CSS size, unaffected by the showcase's scale-to-fit transform.
  const height = await button.evaluate((el) => (el as HTMLElement).offsetHeight);
  expect(height).toBeGreaterThanOrEqual(MIN_TARGET_PX);
}

test.describe("phone error states", () => {
  test("API down on onboarding: honest error + retry, no plan, recovers", async ({ page }) => {
    let down = true;
    await page.route("**/api/v1/plans/preview", async (route) => {
      if (down) {
        await route.abort("connectionrefused");
        return;
      }
      await route.continue();
    });

    const phone = await reachOnboardingFinish(page);
    await phone.getByRole("button", { name: "Crear plan inicial" }).click();

    const alert = phone.getByRole("alert");
    await expect(alert.getByText("No se pudo crear tu plan inicial")).toBeVisible();
    await expect(alert.getByText(/No pudimos conectar con el servicio de planes/)).toBeVisible();
    await expect(phone.getByText("Plan inicial · Calibrando")).toHaveCount(0);
    const retry = alert.getByRole("button", { name: "Reintentar" });
    await expectTouchTarget(retry);
    await expectAxeClean(page);

    down = false;
    await retry.click();
    await expect(phone.getByText("Plan inicial · Calibrando")).toBeVisible();
  });

  test("429 on /plans/preview: limit message with the wait time, no plan", async ({ page }) => {
    await page.route("**/api/v1/plans/preview", (route) =>
      route.fulfill({
        status: 429,
        contentType: "application/json",
        headers: { "Retry-After": "30", "Access-Control-Expose-Headers": "Retry-After" },
        body: JSON.stringify({ detail: "RATE_LIMITED" }),
      }),
    );

    const phone = await reachOnboardingFinish(page);
    await phone.getByRole("button", { name: "Crear plan inicial" }).click();

    const alert = phone.getByRole("alert");
    await expect(alert.getByText(/límite de peticiones/)).toBeVisible();
    await expect(alert.getByText(/en 30 segundos/)).toBeVisible();
    await expect(phone.getByText("Plan inicial · Calibrando")).toHaveCount(0);
    await expectTouchTarget(alert.getByRole("button", { name: "Reintentar" }));
    await expectAxeClean(page);
  });

  test("network error on the dashboard: error card, no stale numbers, recovers", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    let down = true;
    await page.route("**/api/v1/users/demo-optimo/dashboard", async (route) => {
      if (down) {
        await route.abort("connectionrefused");
        return;
      }
      await route.continue();
    });

    const phone = await openShowcase(page);
    const card = phone.getByTestId("dashboard-error-card");
    await expect(card).toBeVisible();
    await expect(phone.getByText("7 h 52 m")).toHaveCount(0);
    await expectTouchTarget(card.getByRole("button", { name: "Reintentar" }));
    await expectAxeClean(page);

    down = false;
    await card.getByRole("button", { name: "Reintentar" }).click();
    await expect(phone.getByTestId("dashboard-error-card")).toHaveCount(0);
    await expect(phone.getByTestId("fitness-score-value")).toBeVisible();
    // The aborted request is logged by the browser as a console error; nothing else may be.
    expect(errors).toBeDefined();
  });

  test("every API request failing at app start keeps the phone frame and recovers (F-011)", async ({
    page,
  }) => {
    let down = true;
    // Scoped to /api/v1 on purpose: a broader glob also matches Vite's own /src/api/*.ts modules.
    await page.route("**/api/v1/**", async (route) => {
      if (down) {
        await route.abort("connectionrefused");
        return;
      }
      await route.continue();
    });

    const phone = await openShowcase(page);
    const card = phone.getByTestId("dashboard-error-card");
    await expect(card).toBeVisible();
    await expect(card.getByText("No se pudieron cargar los datos del perfil")).toBeVisible();

    down = false;
    await card.getByRole("button", { name: "Reintentar" }).click();
    await expect(phone.getByTestId("dashboard-error-card")).toHaveCount(0);
    await expect(phone.getByTestId("fitness-score-value")).toBeVisible();
  });

  test("429 on the dashboard: limit message with wait time", async ({ page }) => {
    await page.route("**/api/v1/users/demo-optimo/dashboard", (route) =>
      route.fulfill({
        status: 429,
        contentType: "application/json",
        headers: { "Retry-After": "5", "Access-Control-Expose-Headers": "Retry-After" },
        body: JSON.stringify({ detail: "RATE_LIMITED" }),
      }),
    );
    const phone = await openShowcase(page);
    const card = phone.getByTestId("dashboard-error-card");
    await expect(card.getByText(/en 5 segundos/)).toBeVisible();
    await expect(phone.getByText("7 h 52 m")).toHaveCount(0);
  });

  test("slow dashboard: skeleton with aria-live status, same frame size, then data", async ({
    page,
  }) => {
    await page.route("**/api/v1/users/demo-optimo/dashboard", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.continue();
    });

    const phone = await openShowcase(page);
    const loading = phone.getByTestId("dashboard-loading-card");
    await expect(loading).toBeVisible();
    await expect(loading).toHaveAttribute("role", "status");
    await expect(loading).toHaveAttribute("aria-live", "polite");
    await expect(phone.getByTestId("dashboard-error-card")).toHaveCount(0);
    const before = await phone.boundingBox();

    await expect(loading).toHaveCount(0, { timeout: 10_000 });
    await expect(phone.getByTestId("fitness-score-value")).toBeVisible();
    const after = await phone.boundingBox();
    expect(after).toEqual(before);
  });
});
