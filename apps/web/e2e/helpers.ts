import { expect, type Locator, type Page } from "@playwright/test";

export const MOBILE_AI_NOTICE = "Generado por IA · Orientación deportiva, no consejo médico";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

export function trackErrors(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  return {
    assertNoErrors() {
      expect(pageErrors, "unexpected uncaught page errors").toEqual([]);
      expect(consoleErrors, "unexpected console.error messages").toEqual([]);
    },
  };
}

/** Opens the default `/` mobile showcase, optionally on a given demo scenario. */
export async function openShowcase(page: Page, scenarioLabel?: RegExp): Promise<Locator> {
  await page.goto("/");
  const phone = page.getByTestId("phone-frame");
  await expect(phone).toBeVisible();
  if (scenarioLabel) {
    await page
      .getByLabel("Selector de escenarios demo")
      .getByRole("button", { name: scenarioLabel })
      .click();
  }
  return phone;
}

export function testGuide(page: Page): Locator {
  return page.getByLabel("Guía de prueba del escenario activo");
}

export async function selectTab(phone: Locator, name: string) {
  const tab = phone
    .getByRole("tablist", { name: "Navegación principal móvil" })
    .getByRole("tab", { name, exact: true });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}

/** RF-05 guardrail: closed inputs only, and no emojis in the rendered page. */
export async function assertClosedInputsAndNoEmojis(page: Page) {
  await expect(page.locator("textarea")).toHaveCount(0);
  await expect(page.locator('input[type="text"], input:not([type])')).toHaveCount(0);
  const text = (await page.locator("body").textContent()) ?? "";
  expect(EMOJI_PATTERN.test(text)).toBe(false);
}
