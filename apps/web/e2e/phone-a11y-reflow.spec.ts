import { expect, type Locator, type Page, test } from "@playwright/test";
import { openShowcase, selectTab } from "./helpers";

// Fixed clock: the suite must not depend on the real date or weekday.
const FIXED_NOW = new Date("2026-03-11T09:00:00.000Z");
const TABS = ["Resumen", "Entreno", "Nutrición", "Salud"] as const;

test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(FIXED_NOW);
});

async function expectNoHorizontalPageScroll(page: Page, screen: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `horizontal page scroll on "${screen}"`).toBeLessThanOrEqual(clientWidth + 1);
}

/** Every visible button must sit inside the viewport horizontally and keep its label unclipped. */
async function expectButtonsNotClipped(page: Page, scope: Locator, screen: string) {
  const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
  const clipped = await scope.getByRole("button").evaluateAll(
    (buttons, width) =>
      buttons
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        })
        .filter((b) => {
          const r = b.getBoundingClientRect();
          const outside = r.left < -1 || r.right > width + 1;
          const textClipped =
            b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).overflowX !== "visible";
          return outside || textClipped;
        })
        .map((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").trim().slice(0, 40)),
    viewportWidth,
  );
  expect(clipped, `clipped buttons on "${screen}"`).toEqual([]);
}

test.describe("reflow at 320x568 and 200% device scale (WCAG 1.4.10)", () => {
  test.use({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2 });

  test("no horizontal scroll and no clipped buttons on every tab", async ({ page }) => {
    const phone = await openShowcase(page);
    for (const tab of TABS) {
      await selectTab(phone, tab);
      await expectNoHorizontalPageScroll(page, tab);
      await expectButtonsNotClipped(page, phone, tab);
    }
  });

  test("briefing keeps its controls reachable", async ({ page }) => {
    const phone = await openShowcase(page);
    await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
    await expect(phone.getByRole("progressbar")).toBeVisible();
    await expectNoHorizontalPageScroll(page, "briefing");
    await expectButtonsNotClipped(page, phone, "briefing");
  });
});

test.describe("forced colors", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("focus ring and borders stay visible and the tab bar keeps its information", async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    const phone = await openShowcase(page);
    expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);

    const tablist = phone.getByRole("tablist", { name: "Navegación principal móvil" });
    for (const tab of TABS) {
      await expect(tablist.getByRole("tab", { name: tab, exact: true })).toBeVisible();
    }
    await expect(tablist.getByRole("tab", { selected: true })).toHaveCount(1);

    const focusable = tablist.getByRole("tab", { name: "Entreno", exact: true });
    await focusable.focus();
    const outline = await focusable.evaluate((el) => {
      const s = getComputedStyle(el);
      return { style: s.outlineStyle, width: Number.parseFloat(s.outlineWidth) };
    });
    expect(outline.style, "focus outline must not be removed").not.toBe("none");
    expect(outline.width).toBeGreaterThan(0);
  });
});

test.describe("large text (font-size 200%)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("tab bar labels do not overlap each other", async ({ page }) => {
    const phone = await openShowcase(page);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    const tablist = phone.getByRole("tablist", { name: "Navegación principal móvil" });
    const boxes = [];
    for (const tab of TABS) {
      const box = await tablist.getByRole("tab", { name: tab, exact: true }).boundingBox();
      expect(box, `tab ${tab} must be rendered`).not.toBeNull();
      if (box) boxes.push({ tab, ...box });
    }
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        if (!a) continue;
        const b = boxes[j];
        if (!b) continue;
        const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
        expect(
          overlapX > 1 && overlapY > 1,
          `tabs "${a.tab}" and "${b.tab}" overlap at 200% text`,
        ).toBe(false);
      }
    }
  });
});

test.describe("prefers-contrast", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("more-contrast keeps all tabs reachable and selected state exposed", async ({ page }) => {
    await page.emulateMedia({ contrast: "more" });
    const phone = await openShowcase(page);
    expect(await page.evaluate(() => matchMedia("(prefers-contrast: more)").matches)).toBe(true);
    for (const tab of TABS) {
      await selectTab(phone, tab);
    }
  });
});
