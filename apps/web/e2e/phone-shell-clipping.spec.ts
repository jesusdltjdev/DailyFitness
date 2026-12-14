import { expect, test } from "@playwright/test";

const SHORT_VIEWPORT = { width: 1024, height: 600 } as const;

test.describe("Short desktop window keeps the showcase side panels reachable", () => {
  test("1024×600: phone fully visible and the last item of each side panel scrolls into view", async ({
    page,
  }) => {
    await page.setViewportSize(SHORT_VIEWPORT);
    await page.goto("/");
    await expect(page.getByTestId("showcase-shell")).toHaveAttribute("data-shell-mode", "desktop");

    const phoneBox = await page.getByTestId("phone-frame").boundingBox();
    expect(phoneBox, "phone frame must be rendered").not.toBeNull();
    if (phoneBox) {
      expect(phoneBox.y).toBeGreaterThanOrEqual(-1);
      expect(phoneBox.y + phoneBox.height).toBeLessThanOrEqual(SHORT_VIEWPORT.height + 1);
    }

    for (const label of ["Panel de escenarios", "Panel de pruebas"]) {
      const panel = page.getByRole("complementary", { name: label });
      const scroller = panel.locator(".shell-panel-scroll");
      const lastItem = scroller.locator("xpath=(.//*[not(*)])[last()]");
      await lastItem.scrollIntoViewIfNeeded();

      const [itemBox, scrollerBox] = await Promise.all([
        lastItem.boundingBox(),
        scroller.boundingBox(),
      ]);
      expect(itemBox, `${label}: last item must have a box`).not.toBeNull();
      expect(scrollerBox, `${label}: scroller must have a box`).not.toBeNull();
      if (!itemBox || !scrollerBox) continue;
      expect(itemBox.y + itemBox.height).toBeLessThanOrEqual(
        scrollerBox.y + scrollerBox.height + 1,
      );
      expect(itemBox.y + itemBox.height).toBeLessThanOrEqual(SHORT_VIEWPORT.height);
      expect(scrollerBox.y + scrollerBox.height).toBeLessThanOrEqual(SHORT_VIEWPORT.height);

      // Keyboard users can scroll the region: it is focusable (no trap, Tab moves on)
      await scroller.focus();
      await expect(scroller).toBeFocused();
    }
  });
});
