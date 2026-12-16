import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures";
import { openShowcase, trackErrors } from "./helpers";

// Scenario templates are static, so these specs do not depend on the real weekday.
const BLOCKING_IMPACTS = ["serious", "critical"];

async function expectNoBlockingViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  expect(violations.filter((v) => v.impact && BLOCKING_IMPACTS.includes(v.impact))).toEqual([]);
}

test.describe("Resumen training card pager", () => {
  test("mouse swipe reaches the gym slide, opens it and back keeps slide 2", async ({ page }) => {
    const errors = trackErrors(page);
    const phone = await openShowcase(page);
    const dot1 = phone.getByRole("button", { name: "Ir a la sesión 1 de 2" });
    const dot2 = phone.getByRole("button", { name: "Ir a la sesión 2 de 2" });
    await expect(dot1).toHaveAttribute("aria-current", "true");
    await expect(phone.getByTestId("resumen-today-title")).toBeVisible();
    await expectNoBlockingViolations(page);

    const pager = phone.getByTestId("resumen-training-pager");
    const rect = await pager.boundingBox();
    if (!rect) throw new Error("pager has no box");
    const y = rect.y + rect.height / 2;
    await page.mouse.move(rect.x + rect.width - 30, y);
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width / 2, y, { steps: 6 });
    await page.mouse.move(rect.x + 30, y, { steps: 6 });
    await page.mouse.up();
    // The swipe must not have opened the running detail.
    await expect(dot2).toHaveAttribute("aria-current", "true");
    await expect(phone.getByTestId("resumen-training-card")).toBeVisible();
    await expect(phone.getByText("Gimnasio · Tren Superior A")).toBeVisible();
    await expectNoBlockingViolations(page);

    await phone.getByTestId("resumen-training-gym-slide").click();
    await expect(phone.getByTestId("live-gym-view")).toBeVisible();
    await phone
      .getByRole("button", { name: /Volver/ })
      .first()
      .click();
    await expect(dot2).toHaveAttribute("aria-current", "true");
    await expect(phone.getByTestId("resumen-training-gym-slide")).toBeVisible();

    await dot1.click();
    await expect(dot1).toHaveAttribute("aria-current", "true");
    await phone.getByTestId("resumen-training-running-slide").click();
    await expect(phone.getByTestId("resumen-training-card")).toHaveCount(0);
    errors.assertNoErrors();
  });

  test("a single session shows no dots", async ({ page }) => {
    const phone = await openShowcase(page, /Elena · Sesión no realizada/);
    await expect(phone.getByTestId("resumen-training-running-slide")).toBeVisible();
    await expect(phone.getByRole("button", { name: /Ir a la sesión/ })).toHaveCount(0);
    await expectNoBlockingViolations(page);
  });
});
