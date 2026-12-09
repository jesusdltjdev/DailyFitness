import { expect, test } from "@playwright/test";
import {
  assertClosedInputsAndNoEmojis,
  MOBILE_AI_NOTICE,
  openShowcase,
  selectTab,
  testGuide,
  trackErrors,
} from "./helpers";

const SCENARIOS = [
  { button: /Carlos · Atleta híbrido/, guide: "Carlos · Atleta híbrido" },
  { button: /Sofía · Veto de seguridad/, guide: "Sofía · Veto de seguridad" },
  { button: /Marcos · Cambio moderado/, guide: "Marcos · Cambio moderado" },
  { button: /Elena · Sesión no realizada/, guide: "Elena · Sesión no realizada" },
  { button: /Onboarding \(8 pasos\)/, guide: "Onboarding (8 pasos)" },
] as const;

test("/ serves the mobile showcase with Art. 50 notice and no page or console errors", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page);

  await expect(phone.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await expect(phone.getByText("Viernes, 4 de diciembre de 2026")).toBeVisible();
  await expect(phone.getByText(MOBILE_AI_NOTICE)).toBeVisible();
  await expect(testGuide(page).getByText("Carlos · Atleta híbrido")).toBeVisible();
  // The API-connected desktop app is not the default any more.
  await expect(page.getByLabel("Perfil fisiológico")).toHaveCount(0);

  await assertClosedInputsAndNoEmojis(page);
  errors.assertNoErrors();
});

test("switches every demo scenario and keeps guardrails", async ({ page }) => {
  const errors = trackErrors(page);
  await openShowcase(page);
  const selector = page.getByLabel("Selector de escenarios demo");

  for (const scenario of SCENARIOS) {
    const button = selector.getByRole("button", { name: scenario.button });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(testGuide(page).getByText(scenario.guide, { exact: true })).toBeVisible();
    await assertClosedInputsAndNoEmojis(page);
  }

  await expect(
    page.getByTestId("phone-frame").getByText("Bienvenido a DailyFitness"),
  ).toBeVisible();
  errors.assertNoErrors();
});

test("navigates the four core tabs and resets the session", async ({ page }) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page);

  await selectTab(phone, "Salud");
  await expect(phone.getByRole("heading", { name: "Salud" })).toBeVisible();
  await selectTab(phone, "Entreno");
  await expect(phone.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();
  await selectTab(phone, "Nutrición");
  await expect(phone.getByRole("heading", { name: "Nutrición" })).toBeVisible();

  await page.getByRole("button", { name: "Reiniciar sesión" }).click();
  await expect(phone.getByRole("tab", { name: "Resumen", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(phone.getByText("Constancia semanal")).toBeVisible();
  errors.assertNoErrors();
});

test("Perfil y ajustes pushes the Resumen semanal and Conexiones detail screens", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page);

  await phone.getByRole("button", { name: "Perfil y ajustes" }).click();
  const hub = phone.getByTestId("profile-hub");
  await expect(hub.getByRole("heading", { name: "Perfil y ajustes" })).toBeVisible();
  await expect(phone.getByRole("tablist")).toHaveCount(0);

  await hub.getByRole("button", { name: /Resumen semanal/ }).click();
  const weekly = phone.getByTestId("weekly-summary-detail");
  await expect(weekly.getByText("Semana del 30 nov al 6 dic")).toBeVisible();
  await expect(weekly.getByText(MOBILE_AI_NOTICE)).toBeVisible();
  await assertClosedInputsAndNoEmojis(page);
  await weekly.getByRole("button", { name: "Volver a Perfil y ajustes" }).click();

  await hub.getByRole("button", { name: /Apple Salud \/ Dispositivos/ }).click();
  const connections = phone.getByTestId("health-connections-detail");
  await expect(connections.getByRole("heading", { name: "Conexiones" })).toBeVisible();
  const calendar = connections.getByRole("switch", { name: "Sincronizar Google Calendar" });
  await calendar.click();
  await expect(calendar).toHaveAttribute("aria-checked", "false");
  await assertClosedInputsAndNoEmojis(page);
  await connections.getByRole("button", { name: "Volver a Perfil y ajustes" }).click();
  await expect(hub.getByRole("button", { name: /Google Calendar/ })).toContainText("Desactivado");

  await hub.getByRole("button", { name: "Volver a Resumen" }).click();
  await expect(phone.getByText("Constancia semanal")).toBeVisible();
  errors.assertNoErrors();
});

test("keeps the API-connected desktop app reachable at /?legacy=1", async ({ page }) => {
  await page.goto("/?legacy=1");
  await expect(page.getByLabel("Perfil fisiológico")).toBeVisible();
  await expect(page.getByTestId("phone-frame")).toHaveCount(0);
});
