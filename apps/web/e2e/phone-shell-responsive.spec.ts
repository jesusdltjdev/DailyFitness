import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { assertClosedInputsAndNoEmojis, selectTab, trackErrors } from "./helpers";

const IPHONE_ASPECT_RATIO = 390 / 844;

async function expectRectInsideViewport(
  locator: Locator,
  viewport: { width: number; height: number },
) {
  const box = await locator.boundingBox();
  expect(box, "expected element to have a visible bounding box").not.toBeNull();
  if (!box) return;
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
}

async function expectModalInsidePhoneScreen(dialog: Locator, phoneScreen: Locator) {
  await expect(dialog).toBeVisible();
  const [dialogBox, screenBox] = await Promise.all([
    dialog.boundingBox(),
    phoneScreen.boundingBox(),
  ]);
  expect(dialogBox, "dialog must have bounding box").not.toBeNull();
  expect(screenBox, "phone-screen must have bounding box").not.toBeNull();
  if (!dialogBox || !screenBox) return;

  expect(dialogBox.x).toBeGreaterThanOrEqual(screenBox.x - 1);
  expect(dialogBox.y).toBeGreaterThanOrEqual(screenBox.y - 1);
  expect(dialogBox.x + dialogBox.width).toBeLessThanOrEqual(screenBox.x + screenBox.width + 1);
  expect(dialogBox.y + dialogBox.height).toBeLessThanOrEqual(screenBox.y + screenBox.height + 1);

  const backdropPosition = await dialog.evaluate((el) => {
    const parent = el.parentElement;
    return parent ? window.getComputedStyle(parent).position : "";
  });
  expect(backdropPosition).not.toBe("fixed");
}

async function expectNoOuterVerticalScroll(page: Page) {
  const overflow = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollY: window.scrollY,
  }));
  expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.innerHeight + 1);
  expect(overflow.scrollY).toBe(0);
}

test.describe("Responsive phone shell, uniform scaling, scroll containment, and modal bounds", () => {
  test("desktop viewports (600px to 1200px tall) keep phone centered, scaled uniformly, fully visible, and trap modals inside screen", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const desktopViewports = [
      { width: 1440, height: 900 },
      { width: 1280, height: 640 },
      { width: 1024, height: 600 },
      { width: 1440, height: 1200 },
    ] as const;

    await page.setViewportSize(desktopViewports[0]);
    await page.goto("/");

    const shell = page.getByTestId("showcase-shell");
    const phoneFrame = page.getByTestId("phone-frame");
    const phoneScreen = page.getByTestId("phone-screen");
    const scroller = page.getByTestId("phone-scroll-container");

    for (const vp of desktopViewports) {
      await page.setViewportSize(vp);
      await expect(shell).toHaveAttribute("data-shell-mode", "desktop");
      await expect(phoneFrame).toHaveAttribute("data-phone-mode", "framed");

      await expectNoOuterVerticalScroll(page);
      await expectRectInsideViewport(phoneFrame, vp);

      const screenBox = await phoneScreen.boundingBox();
      expect(screenBox).not.toBeNull();
      if (screenBox) {
        const ratio = screenBox.width / screenBox.height;
        expect(Math.abs(ratio - IPHONE_ASPECT_RATIO)).toBeLessThan(0.015);
      }
    }

    // Verify phone-screen CSS containment and overscroll-behavior on inner scroller
    const cssProps = await page.evaluate(() => {
      const screen = document.querySelector('[data-testid="phone-screen"]');
      const scrollEl = document.querySelector('[data-testid="phone-scroll-container"]');
      return {
        contain: screen ? window.getComputedStyle(screen).contain : "",
        overscrollY: scrollEl ? window.getComputedStyle(scrollEl).overscrollBehaviorY : "",
      };
    });
    expect(cssProps.contain).toContain("layout");
    expect(cssProps.contain).toContain("paint");
    expect(cssProps.overscrollY).toBe("contain");

    // Verify inner scroll does not chain to the outer page at top or bottom
    await page.setViewportSize({ width: 1440, height: 900 });
    const scrollerBox = await scroller.boundingBox();
    if (scrollerBox) {
      await page.mouse.move(
        scrollerBox.x + scrollerBox.width / 2,
        scrollerBox.y + scrollerBox.height / 2,
      );
      await page.mouse.wheel(0, 1800);
      await page.mouse.wheel(0, -1800);
    }
    await expectNoOuterVerticalScroll(page);

    // Verify Nutrición modals stay strictly inside phone-screen bounds
    await selectTab(phoneFrame, "Nutrición");
    await expect(phoneFrame.getByText("Presupuesto de hoy")).toBeVisible();

    await phoneFrame.getByRole("button", { name: "Ajustar meta nutricional" }).click();
    const goalDialog = phoneFrame.getByRole("dialog", { name: "Meta nutricional" });
    await expectModalInsidePhoneScreen(goalDialog, phoneScreen);
    await goalDialog.getByRole("button", { name: "Cancelar" }).click();

    await phoneFrame.getByRole("button", { name: /Registrar peso/ }).click();
    const weightDialog = phoneFrame.getByRole("dialog", { name: "Registrar peso" });
    await expectModalInsidePhoneScreen(weightDialog, phoneScreen);
    await weightDialog.getByRole("button", { name: "Cancelar" }).click();

    // Verify MonthlyPlanSheet stays inside phone-screen bounds
    await selectTab(phoneFrame, "Entreno");
    await phoneFrame.getByRole("button", { name: /Ver 4 sem/ }).click();
    const planDialog = phoneFrame.getByRole("dialog", { name: "Plan de 4 semanas" });
    await expectModalInsidePhoneScreen(planDialog, phoneScreen);
    await planDialog.getByRole("button", { name: /Volver/ }).click();

    await assertClosedInputsAndNoEmojis(page);
    errors.assertNoErrors();
  });

  test("tablet viewport (768×1024) scales phone uniformly inside viewport alongside side panel and traps modals", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const vp = { width: 768, height: 1024 };
    await page.setViewportSize(vp);
    await page.goto("/");

    const shell = page.getByTestId("showcase-shell");
    const phoneFrame = page.getByTestId("phone-frame");
    const phoneScreen = page.getByTestId("phone-screen");

    await expect(shell).toHaveAttribute("data-shell-mode", "tablet");
    await expect(phoneFrame).toHaveAttribute("data-phone-mode", "framed");
    await expect(page.getByLabel("Selector de escenarios demo")).toBeVisible();
    await expect(page.getByLabel("Guía de prueba del escenario activo")).toBeVisible();

    await expectNoOuterVerticalScroll(page);
    await expectRectInsideViewport(phoneFrame, vp);

    const screenBox = await phoneScreen.boundingBox();
    expect(screenBox).not.toBeNull();
    if (screenBox) {
      const ratio = screenBox.width / screenBox.height;
      expect(Math.abs(ratio - IPHONE_ASPECT_RATIO)).toBeLessThan(0.015);
    }

    await selectTab(phoneFrame, "Nutrición");
    await expect(phoneFrame.getByText("Presupuesto de hoy")).toBeVisible();
    await phoneFrame.getByRole("button", { name: "Ajustar meta nutricional" }).click();
    const goalDialog = phoneFrame.getByRole("dialog", { name: "Meta nutricional" });
    await expectModalInsidePhoneScreen(goalDialog, phoneScreen);
    await goalDialog.getByRole("button", { name: "Cancelar" }).click();

    await assertClosedInputsAndNoEmojis(page);
    errors.assertNoErrors();
  });

  test("phone viewports (390×844 and 320×568) fill screen natively, move controls into classic hamburger drawer with focus trap/Escape, and trap modals", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const phoneViewports = [
      { width: 390, height: 844 },
      { width: 320, height: 568 },
    ] as const;

    await page.setViewportSize(phoneViewports[0]);
    await page.goto("/");

    const shell = page.getByTestId("showcase-shell");
    const phoneFrame = page.getByTestId("phone-frame");
    const phoneScreen = page.getByTestId("phone-screen");

    for (const vp of phoneViewports) {
      await page.setViewportSize(vp);
      await expect(shell).toHaveAttribute("data-shell-mode", "mobile");
      await expect(phoneFrame).toHaveAttribute("data-phone-mode", "native");
      await expectNoOuterVerticalScroll(page);
      await expectRectInsideViewport(phoneFrame, vp);

      // Native fullscreen fills viewport width and height with no bezel
      const frameBox = await phoneFrame.boundingBox();
      expect(frameBox).not.toBeNull();
      if (frameBox) {
        expect(Math.abs(frameBox.width - vp.width)).toBeLessThanOrEqual(1);
        expect(Math.abs(frameBox.height - vp.height)).toBeLessThanOrEqual(1);
      }

      // Classic icon-only hamburger button with aria-label="Menú" and zero visible text
      const menuBtn = page.getByRole("button", { name: "Menú" });
      await expect(menuBtn).toBeVisible();
      const menuMeta = await menuBtn.evaluate((el) => ({
        tagName: el.tagName,
        text: el.textContent?.trim() ?? "",
        hasSvg: el.querySelector("svg") !== null,
      }));
      expect(menuMeta).toEqual({ tagName: "BUTTON", text: "", hasSvg: true });
    }

    // Test drawer opening, focus trap, Escape close, and scenario switch at 390×844
    await page.setViewportSize({ width: 390, height: 844 });
    const menuBtn = page.getByRole("button", { name: "Menú" });
    await menuBtn.click();

    const drawer = page.getByRole("dialog", { name: "Menú de escenarios demo" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByLabel("Selector de escenarios demo")).toBeVisible();
    await expect(drawer.getByLabel("Guía de prueba del escenario activo")).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Reiniciar sesión" })).toBeVisible();

    // Focus trap: Shift+Tab from first element stays inside drawer
    await page.keyboard.press("Shift+Tab");
    const focusedInsideDrawer = await drawer.evaluate((el) => el.contains(document.activeElement));
    expect(focusedInsideDrawer).toBe(true);

    // Escape closes drawer and returns focus to the Menú button
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(menuBtn).toBeFocused();

    // Re-open drawer and switch to Sofía
    await menuBtn.click();
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: /Sofía · Veto de seguridad/ }).click();
    await expect(drawer).toHaveCount(0);
    await expect(phoneFrame.getByText("Rodaje suave Z2 · 30 min").first()).toBeVisible();

    // Verify modals stay inside phone-screen on 320×568 too
    await page.setViewportSize({ width: 320, height: 568 });
    await selectTab(phoneFrame, "Nutrición");
    await expect(phoneFrame.getByText("Presupuesto de hoy")).toBeVisible();
    await phoneFrame.getByRole("button", { name: "Ajustar meta nutricional" }).click();
    const goalDialog = phoneFrame.getByRole("dialog", { name: "Meta nutricional" });
    await expectModalInsidePhoneScreen(goalDialog, phoneScreen);
    await goalDialog.getByRole("button", { name: "Cancelar" }).click();

    await assertClosedInputsAndNoEmojis(page);
    errors.assertNoErrors();
  });
});
