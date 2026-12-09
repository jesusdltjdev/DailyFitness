import { expect, test } from "@playwright/test";
import {
  assertClosedInputsAndNoEmojis,
  MOBILE_AI_NOTICE,
  openShowcase,
  selectTab,
  testGuide,
  trackErrors,
} from "./helpers";

test("core tabs render the canonical 4 Dec 2026 mock data", async ({ page }) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page);

  await expect(phone.getByText("Estado físico")).toBeVisible();
  await expect(phone.getByText("Constancia semanal")).toBeVisible();

  await selectTab(phone, "Salud");
  await expect(phone.getByText("7 h 48 m")).toBeVisible();
  await expect(phone.getByText("Variabilidad (VHR)")).toBeVisible();
  await expect(phone.getByText("1,06 · Óptima")).toBeVisible();

  await selectTab(phone, "Entreno");
  await expect(phone.getByText("Plan de 4 semanas · 10K")).toBeVisible();
  await expect(phone.getByText("Sesiones de hoy")).toBeVisible();

  await selectTab(phone, "Nutrición");
  await expect(phone.getByText("Presupuesto de hoy")).toBeVisible();
  await expect(phone.getByText("Proteína", { exact: true })).toBeVisible();
  await expect(phone.getByText(MOBILE_AI_NOTICE)).toBeVisible();

  await assertClosedInputsAndNoEmojis(page);
  errors.assertNoErrors();
});

test("consistency calendar, Salud detail views, and Nutrición modals work end-to-end", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page);

  // Resumen -> Constancia semanal -> Detail_Calendario_Constancia
  await phone.getByRole("button", { name: /Constancia semanal/ }).click();
  await expect(phone.getByTestId("consistency-calendar-detail")).toBeVisible();
  await expect(phone.getByRole("heading", { name: "Diciembre 2026" })).toBeVisible();
  await expect(phone.getByRole("tablist", { name: "Navegación principal móvil" })).toHaveCount(0);
  await phone.getByRole("button", { name: "Volver a Resumen" }).click();
  await expect(phone.getByRole("tablist", { name: "Navegación principal móvil" })).toBeVisible();

  // Salud -> Sueño detail
  await selectTab(phone, "Salud");
  await phone.getByRole("button", { name: /Sueño · 7 días/ }).click();
  await expect(phone.getByTestId("sleep-detail-view")).toBeVisible();
  await expect(phone.getByText("Hipnograma completo")).toBeVisible();
  await phone.getByRole("button", { name: "Volver a Salud" }).click();

  // Salud -> VHR detail
  await phone.getByRole("button", { name: /Variabilidad \(VHR\)/ }).click();
  await expect(phone.getByTestId("hrv-detail-view")).toBeVisible();
  await phone.getByRole("button", { name: "Volver a Salud" }).click();

  // Nutrición -> Combustible detail + Meta nutricional modal
  await selectTab(phone, "Nutrición");
  await phone.getByRole("button", { name: /Combustible de entreno/ }).click();
  await expect(phone.getByTestId("fueling-detail-view")).toBeVisible();
  await phone.getByRole("button", { name: "Volver a Nutrición" }).click();

  await phone.getByRole("button", { name: "Ajustar meta nutricional" }).click();
  const goalDialog = page.getByRole("dialog", { name: "Meta nutricional" });
  await goalDialog.getByRole("button", { name: /Mantenimiento/ }).click();
  await goalDialog.getByRole("button", { name: "Guardar meta nutricional" }).click();
  await expect(phone.getByText("Mantenimiento · 0")).toBeVisible();

  await assertClosedInputsAndNoEmojis(page);
  errors.assertNoErrors();
});

test("Tab_03d opens the 4-week plan without jargon and closes cleanly", async ({ page }) => {
  const phone = await openShowcase(page);
  await selectTab(phone, "Entreno");

  await phone.getByRole("button", { name: /Ver 4 sem/ }).click();
  const plan = phone.getByRole("dialog", { name: "Plan de 4 semanas" });
  await expect(plan.getByText(/Semana 1 · Próximos 7 días/)).toBeVisible();
  await expect(plan.getByText(/Revisión del bloque/)).toBeVisible();
  expect(((await plan.textContent()) ?? "").toLowerCase()).not.toContain("mesociclo");

  await plan.getByRole("button", { name: /Volver/ }).click();
  await expect(phone.getByRole("dialog", { name: "Plan de 4 semanas" })).toHaveCount(0);
});

test("Perfil y ajustes and Entrenamiento y zonas FC update the plan for this session", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page);

  await phone.getByRole("button", { name: "Perfil y ajustes" }).click();
  const hub = phone.getByTestId("profile-hub");
  await expect(hub.getByRole("heading", { name: "Perfil y ajustes" })).toBeVisible();
  await expect(hub.getByText("carlos@ejemplo.com")).toBeVisible();
  await hub.getByRole("button", { name: /Política de privacidad y términos/ }).click();
  const privacy = phone.getByTestId("privacy-account-detail");
  await expect(privacy.getByText(/art. 50 del Reglamento europeo de IA/)).toBeVisible();
  await privacy.getByRole("button", { name: "Volver a Perfil y ajustes" }).click();

  await hub.getByRole("button", { name: /Entrenamiento y zonas FC/ }).click();
  const config = phone.getByTestId("training-config");
  await expect(config.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();

  const wednesday = config.getByRole("button", { name: "Miércoles (X)" });
  await wednesday.click();
  await expect(wednesday).toHaveAttribute("aria-pressed", "true");

  await config.getByRole("button", { name: "Meta del plan: 10K" }).click();
  await phone
    .getByRole("dialog", { name: "Meta del plan" })
    .getByRole("button", { name: "Media maratón" })
    .click();
  await expect(config.getByRole("button", { name: "Meta del plan: Media maratón" })).toBeVisible();

  await config.getByRole("button", { name: /Fecha de carrera/ }).click();
  const dateDialog = phone.getByRole("dialog", { name: "Fecha de la carrera" });
  await dateDialog.getByRole("button", { name: "Domingo, 25 abr 2027" }).click();
  await dateDialog.getByRole("button", { name: "Guardar fecha" }).click();
  await expect(dateDialog).toHaveCount(0);
  await expect(config.getByText("25 abr 2027")).toBeVisible();

  const gym = config.getByRole("switch", { name: "Acceso a gimnasio" });
  await gym.click();
  await expect(gym).toHaveAttribute("aria-checked", "false");
  await expect(
    testGuide(page)
      .getByText(/Configuración actualizada: Media maratón/)
      .first(),
  ).toBeVisible();

  await config.getByRole("button", { name: "Volver a Perfil y ajustes" }).click();
  await expect(hub.getByText("6 días/sem")).toBeVisible();
  await hub.getByRole("button", { name: "Volver a Resumen" }).click();

  await selectTab(phone, "Entreno");
  await expect(phone.getByText(/Objetivo Media maratón \(21K\) · 25 abr 2027/)).toBeVisible();
  await expect(phone.getByRole("button", { name: "Empezar entrenamiento" })).toHaveCount(0);

  await assertClosedInputsAndNoEmojis(page);
  errors.assertNoErrors();
});
