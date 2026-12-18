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

const MONTH_NAMES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const SHORT_MONTHS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

/**
 * Picks the day `daysFromToday` after the machine's local today in the race-date sheet and
 * returns its label as the app writes it ("18 abr 2027"). Specs that onboard against FastAPI run
 * on the real clock, so a fixed race date would expire (the API needs a race date after today).
 */
export async function pickRaceDayFromToday(
  dialog: Locator,
  daysFromToday: number,
): Promise<string> {
  const target = new Date();
  target.setHours(12, 0, 0, 0);
  target.setDate(target.getDate() + daysFromToday);
  const monthLabel = `${MONTH_NAMES_ES[target.getMonth()]} ${target.getFullYear()}`;
  const previous = dialog.getByRole("button", { name: "Mes anterior" });
  const next = dialog.getByRole("button", { name: "Mes siguiente" });
  // Rewind to the first selectable month, then step forward to the target month.
  for (let i = 0; i < 30 && (await previous.isEnabled()); i += 1) {
    await previous.click();
  }
  for (
    let i = 0;
    i < 30 && (await dialog.getByText(monthLabel, { exact: true }).count()) === 0;
    i += 1
  ) {
    await next.click();
  }
  const dayLabel = `${target.getDate()} ${SHORT_MONTHS_ES[target.getMonth()]} ${target.getFullYear()}`;
  await dialog.getByRole("button", { name: new RegExp(`, ${dayLabel}$`) }).click();
  return dayLabel;
}
