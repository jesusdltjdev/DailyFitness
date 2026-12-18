import { expect, test } from "@playwright/test";
import { assertClosedInputsAndNoEmojis, openShowcase, selectTab, trackErrors } from "./helpers";

// The demo showcase pins "today" to Sáb 5 dic, so none of these depend on the real date.

test.describe("Salud tab", () => {
  test("sleep, HRV and resting HR cards open their detail and go back", async ({ page }) => {
    const errors = trackErrors(page);
    const phone = await openShowcase(page);
    await selectTab(phone, "Salud");

    await phone.getByRole("button", { name: /Estado físico · Descanso/ }).click();
    await expect(phone.getByTestId("sleep-detail-view")).toBeVisible();
    await expect(phone.getByText("7 h 52 m").first()).toBeVisible();
    await phone.getByRole("button", { name: "Volver a Salud" }).click();
    await expect(phone.getByTestId("sleep-detail-view")).toHaveCount(0);

    await phone.getByRole("button", { name: /Variabilidad \(VHR\)/ }).click();
    await expect(phone.getByTestId("hrv-detail-view")).toBeVisible();
    await phone.getByRole("button", { name: "Volver a Salud" }).click();
    await expect(phone.getByTestId("hrv-detail-view")).toHaveCount(0);

    await phone.getByRole("button", { name: /FC en reposo/ }).click();
    await expect(phone.getByTestId("resting-hr-detail-view")).toBeVisible();
    await expect(phone.getByTestId("rhr-chart")).toBeVisible();
    await phone.getByRole("button", { name: "Volver a Salud" }).click();
    await expect(phone.getByTestId("resting-hr-detail-view")).toHaveCount(0);
    await expect(phone.getByRole("heading", { name: "Carga y ACWR" })).toBeVisible();

    await assertClosedInputsAndNoEmojis(page);
    errors.assertNoErrors();
  });

  test("colour ranges follow the scenario: optimal vs load peak", async ({ page }) => {
    const phone = await openShowcase(page);
    await selectTab(phone, "Salud");
    await expect(phone.getByText("1,08 · Óptima")).toBeVisible();

    await page
      .getByLabel("Selector de escenarios demo")
      .getByRole("button", { name: /Sofía · Veto de seguridad/ })
      .click();
    await selectTab(phone, "Salud");
    await expect(phone.getByText("1,56 · Pico de carga")).toBeVisible();
    await expect(phone.getByText("Elevada (+9 lpm)")).toBeVisible();
    await expect(phone.getByText("4 h 28 m").first()).toBeVisible();
  });

  test("empty state: a fresh plan shows the calibration card, no invented numbers", async ({
    page,
  }) => {
    const phone = await openShowcase(page, /Onboarding \(8 pasos\)/);
    await phone.getByRole("button", { name: "Empezar configuración" }).click();
    for (let step = 2; step <= 7; step += 1) {
      await phone.getByRole("button", { name: "Continuar" }).click();
    }
    await phone.getByRole("button", { name: "Crear plan inicial" }).click();
    await expect(phone.getByText("Plan inicial · Calibrando")).toBeVisible();

    await selectTab(phone, "Salud");
    await expect(phone.getByText("Salud en calibración inicial")).toBeVisible();
    await expect(phone.getByRole("button", { name: /Variabilidad \(VHR\)/ })).toHaveCount(0);
  });
});

test.describe("Nutrición tab", () => {
  test("shows the budget with the three macros and opens the fuel detail", async ({ page }) => {
    const errors = trackErrors(page);
    const phone = await openShowcase(page);
    await selectTab(phone, "Nutrición");

    const budget = phone.getByTestId("nutrition-budget-card");
    await expect(budget.getByText(/2\.?247 kcal/)).toBeVisible();
    for (const macro of ["Proteína", "Carbos", "Grasas"]) {
      await expect(budget.getByText(macro, { exact: true })).toBeVisible();
    }
    await expect(budget.getByText(/\d+ g/).first()).toBeVisible();

    await phone.getByTestId("nutrition-fueling-card").click();
    await expect(phone.getByTestId("fueling-detail-view")).toBeVisible();
    await phone.getByRole("button", { name: "Volver a Nutrición" }).click();
    await expect(phone.getByTestId("fueling-detail-view")).toHaveCount(0);
    await expect(phone.getByTestId("nutrition-budget-card")).toBeVisible();

    await assertClosedInputsAndNoEmojis(page);
    errors.assertNoErrors();
  });

  test("API 503: error card without numbers, then recovers", async ({ page }) => {
    let down = true;
    await page.route("**/api/v1/users/demo-optimo/dashboard", (route) =>
      down
        ? route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ detail: "SERVICE_UNAVAILABLE" }),
          })
        : route.continue(),
    );
    const phone = await openShowcase(page);
    await selectTab(phone, "Nutrición");
    await expect(phone.getByTestId("dashboard-error-card")).toBeVisible();
    await expect(phone.getByTestId("nutrition-budget-card")).toHaveCount(0);
    await expect(phone.getByText(/kcal/)).toHaveCount(0);

    down = false;
    await phone.getByRole("button", { name: "Reintentar" }).click();
    await expect(phone.getByTestId("dashboard-error-card")).toHaveCount(0);
    await expect(phone.getByTestId("nutrition-budget-card")).toBeVisible();
  });
});
