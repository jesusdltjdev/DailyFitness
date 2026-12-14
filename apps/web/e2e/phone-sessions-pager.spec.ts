import { expect, test } from "@playwright/test";
import { openShowcase, selectTab, trackErrors } from "./helpers";

test.describe("Entreno sessions pager (running + gym today)", () => {
  test("dots, mouse swipe, keyboard, CTA and back keeps the gym slide", async ({ page }) => {
    const errors = trackErrors(page);
    const phone = await openShowcase(page);
    await selectTab(phone, "Entreno");

    const dot1 = phone.getByRole("button", { name: "Ir a la sesión 1 de 2" });
    const dot2 = phone.getByRole("button", { name: "Ir a la sesión 2 de 2" });
    await expect(dot1).toHaveAttribute("aria-current", "true");
    await expect(phone.getByTestId("entreno-running-today-card")).toBeVisible();
    await expect(phone.getByRole("button", { name: "Empezar entrenamiento" })).toHaveCount(0);

    // Mouse drag on the desktop showcase moves to the gym brief.
    const pager = phone.getByTestId("entreno-sessions-pager");
    const rect = await pager.boundingBox();
    if (!rect) throw new Error("pager has no box");
    const y = rect.y + rect.height / 2;
    await page.mouse.move(rect.x + rect.width - 30, y);
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width / 2, y, { steps: 6 });
    await page.mouse.move(rect.x + 30, y, { steps: 6 });
    await page.mouse.up();
    await expect(dot2).toHaveAttribute("aria-current", "true");
    await expect(dot1).not.toHaveAttribute("aria-current", "true");

    // Keyboard on the focused pager goes back and forth.
    await phone.getByRole("region", { name: "Sesiones de hoy" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(dot1).toHaveAttribute("aria-current", "true");
    await page.keyboard.press("ArrowRight");
    await expect(dot2).toHaveAttribute("aria-current", "true");

    // CTA opens Live Gym; back returns to the same slide.
    await phone.getByRole("button", { name: "Empezar entrenamiento" }).click();
    await expect(phone.getByTestId("live-gym-view")).toBeVisible();
    await phone
      .getByRole("button", { name: /Volver/ })
      .first()
      .click();
    await expect(phone.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();
    await expect(dot2).toHaveAttribute("aria-current", "true");
    await expect(phone.getByRole("button", { name: "Empezar entrenamiento" })).toBeVisible();

    // Card body opens the routine detail, back returns to Entreno on the same slide.
    await phone
      .getByTestId("entreno-gym-brief-card")
      .getByRole("button", { name: /Tren Superior A/ })
      .click();
    await expect(phone.getByTestId("routine-detail-view")).toBeVisible();
    await phone
      .getByRole("button", { name: /Volver/ })
      .first()
      .click();
    await expect(dot2).toHaveAttribute("aria-current", "true");

    errors.assertNoErrors();
  });

  test("dots have a 44 x 44 hit area in the native phone layout", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.goto("/");
    await page.getByRole("tab", { name: "Entreno", exact: true }).click();
    const dots = page.getByRole("button", { name: /Ir a la sesión/ });
    await expect(dots).toHaveCount(2);
    for (const box of await Promise.all([0, 1].map((i) => dots.nth(i).boundingBox()))) {
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await context.close();
  });

  test("a day with a single session shows no dots", async ({ page }) => {
    const phone = await openShowcase(page);
    await selectTab(phone, "Entreno");
    await phone.getByRole("button", { name: /Sáb 5 dic/i }).click();
    await expect(phone.getByTestId("entreno-running-today-card")).toBeVisible();
    await expect(phone.getByRole("button", { name: /Ir a la sesión/ })).toHaveCount(0);
  });
});
