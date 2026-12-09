import { expect, type Page, test } from "@playwright/test";

const REST_TITLE = "Día de descanso total";

const fuelCard = (page: Page) => page.getByRole("region", { name: "Nutrición" });

async function recalculateWith(page: Page, button: string) {
  const response = page.waitForResponse(
    (res) =>
      res.url().endsWith("/api/v1/nutrition/recalculate") && res.request().method() === "POST",
  );
  await page.getByRole("button", { name: button }).click();
  expect((await response).status()).toBe(200);
}

for (const profile of ["demo-optimo", "demo-doble"]) {
  test(`CU-05: postpone and restore today's session (${profile})`, async ({ page }) => {
    // `/` now serves the mobile showcase; CU-05 runs against the live API in the desktop app.
    await page.goto("/?legacy=1");
    const selector = page.getByLabel("Perfil fisiológico");
    const label = (
      (await selector.locator(`option[value="${profile}"]`).textContent()) ?? ""
    ).trim();
    await selector.selectOption(profile);

    const coach = page.getByRole("region", { name: "Prescripción del Coach IA" });
    const title = coach.getByRole("heading", { level: 2 });
    await expect(page.getByText(`Perfil activo: ${label}`)).toBeVisible();
    await expect(coach.getByRole("button", { name: "Posponer / Descanso" })).toBeVisible();
    // CU-05 precondition: an active session. The Coach may still adapt it (demo-doble).
    await expect(title).not.toHaveText(REST_TITLE);
    const plannedTitle = (await title.textContent()) ?? "";
    const plannedFuel = (await fuelCard(page).textContent()) ?? "";

    await recalculateWith(page, "Posponer / Descanso");
    await expect(title).toHaveText(REST_TITLE);
    await expect(fuelCard(page)).not.toHaveText(plannedFuel);
    await expect(coach.getByRole("button", { name: "Restaurar sesión" })).toBeVisible();

    await recalculateWith(page, "Restaurar sesión");
    await expect(title).toHaveText(plannedTitle);
    await expect(fuelCard(page)).toHaveText(plannedFuel);
  });
}
