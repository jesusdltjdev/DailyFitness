import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { test } from "./fixtures";
import { trackErrors } from "./helpers";

test.describe("Showcase tour", () => {
  test("laptop: step 1 shows the Coach card with the evidence button, Escape dismisses", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const about = page.getByLabel("Acerca del proyecto");
    await expect(about.getByRole("link", { name: "Código en GitHub" })).toBeVisible();

    await page.getByTestId("tour-entry").click();
    const phone = page.getByTestId("phone-frame");
    await expect(phone.getByTestId("coach-recommendation-card")).toBeVisible();
    await expect(phone.getByRole("button", { name: "Ver evidencia utilizada" })).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("tour-popover")).toBeHidden();
    await expect(page.getByTestId("tour-entry")).toBeVisible();
    errors.assertNoErrors();
  });

  test("phone: «¿Qué mirar?» opens the sheet with the four steps", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await page.getByRole("button", { name: "¿Qué mirar?" }).click();
    const sheet = page.getByTestId("tour-sheet");
    await expect(sheet.getByRole("button", { name: "Ver este paso" })).toHaveCount(4);
    await sheet.getByRole("button", { name: "Ver este paso" }).first().click();
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId("coach-recommendation-card")).toBeVisible();
  });
});
