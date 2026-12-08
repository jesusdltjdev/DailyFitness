import { expect, test } from "@playwright/test";
import { openView, selectProfile, stubOsmTiles, trackErrors, waitForViewReady } from "./helpers";

test("history, health, nutrition, progression, profile, and runs render data or clear empty states", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const requestedTiles = await stubOsmTiles(page);
  await page.goto("/");
  await selectProfile(page, "demo-optimo");

  // 1. History: activity list with filters + weekly summary (or clear empty state).
  await openView(page, "Historial", "Historial y resumen semanal");
  await waitForViewReady(page);
  const historyList = page.getByRole("region", { name: "Actividades recientes" });
  const historyEmpty = page.getByText("Todavía no hay datos registrados.");
  await expect(historyList.or(historyEmpty)).toBeVisible();
  if (await historyList.isVisible()) {
    await expect(page.getByRole("region", { name: "Resumen semanal" })).toBeVisible();

    const filterGroup = page.getByRole("group", { name: "Tipo de actividad" });
    await filterGroup.getByRole("button", { name: "Carrera" }).click();
    await expect(filterGroup.getByRole("button", { name: "Carrera" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await filterGroup.getByRole("button", { name: "Gimnasio" }).click();
    await expect(filterGroup.getByRole("button", { name: "Gimnasio" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await filterGroup.getByRole("button", { name: "Todo" }).click();
  }

  // 2. Health: 7-day overview + extended analysis range switcher (or clear empty state).
  await openView(page, "Salud", "Salud");
  await waitForViewReady(page);
  const healthSleep = page.getByRole("region", { name: "Sueño · 7 días" });
  const healthEmpty = page.getByText("Todavía no hay noches registradas para este perfil.");
  await expect(healthSleep.or(healthEmpty)).toBeVisible();
  if (await healthSleep.isVisible()) {
    await expect(page.getByRole("region", { name: "Variabilidad (VHR)" })).toBeVisible();
    await expect(page.getByRole("region", { name: "FC en reposo · 7 días" })).toBeVisible();

    await page.getByRole("button", { name: "Ver análisis completo ›" }).click();
    await expect(
      page.getByRole("heading", { level: 2, name: "Análisis biométrico y constancia" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "14 días" }).click();
    await expect(page.getByRole("button", { name: "14 días" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByRole("button", { name: "‹ Salud" }).click();
    await expect(healthSleep).toBeVisible();
  }

  // 3. Nutrition: today budget and weekly balance; weight card stays hidden until weight data exists.
  await openView(page, "Nutrición", "Nutrición");
  await waitForViewReady(page);
  await expect(page.getByRole("region", { name: "Presupuesto de hoy" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Balance calórico semanal" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Peso y etapa" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Registrar peso" })).toHaveCount(0);

  // 4. Progression tab inside Entreno (lazy Recharts view): data or clear empty state.
  await openView(page, "Entreno", "Entrenamiento");
  await page.getByRole("button", { name: "Progresión", exact: true }).click();
  await expect(page.getByRole("button", { name: "Progresión", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await waitForViewReady(page);
  const runningVolume = page.getByRole("region", { name: "Volumen semanal de running" });
  const progressionEmpty = page.getByText("Todavía no hay datos registrados.");
  await expect(runningVolume.or(progressionEmpty)).toBeVisible();
  if (await runningVolume.isVisible()) {
    await expect(page.getByRole("region", { name: "Carga y fatiga combinada" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Progresión de fuerza" })).toBeVisible();
  }

  // 5. Profile: read-only demo profile, HR zones Z1-Z5, connections notice, privacy notice.
  await openView(page, "Perfil y conexiones", "Perfil y conexiones");
  await waitForViewReady(page);
  await expect(page.getByRole("region", { name: "Conexiones" })).toContainText(
    "Perfil de demostración con datos sintéticos y de solo lectura",
  );
  await expect(page.getByRole("region", { name: "Datos del perfil" })).toContainText(
    "Demo · solo lectura",
  );
  const levelCard = page.getByRole("region", { name: "Nivel" });
  await expect(levelCard).toBeVisible();
  await expect(levelCard).toContainText("Carrera");
  await expect(levelCard).toContainText("Fuerza");
  await expect(levelCard.getByRole("button")).toHaveCount(0);
  const zonesCard = page.getByRole("region", { name: "Zonas de frecuencia cardiaca" });
  await expect(zonesCard).toBeVisible();
  for (const zone of ["Z1", "Z2", "Z3", "Z4", "Z5"]) {
    await expect(zonesCard.getByText(zone, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("region", { name: "Privacidad" })).toContainText(
    "orientación deportiva, no consejo médico",
  );

  // 6. Runs: either a run selector + detail (with demo OSM tiles) or the clear empty state.
  await openView(page, "Carreras", "Carreras");
  await waitForViewReady(page);
  const runSelector = page.getByRole("combobox", { name: /^Carrera/ });
  const runsEmpty = page.getByText("Todavía no hay carreras registradas.");
  await expect(runSelector.or(runsEmpty)).toBeVisible();
  if (await runSelector.isVisible()) {
    await expect(
      page.getByRole("img", { name: "Recorrido de la carrera sobre mapa de calles" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /© OpenStreetMap contributors/ })).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/copyright",
    );
    await expect.poll(() => requestedTiles.length).toBeGreaterThan(0);
  }

  errors.assertNoErrors();
});

test("fatigued demo profile renders guardrail notice and 4-week plan without errors", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await selectProfile(page, "demo-fatiga");

  const coach = page.getByRole("region", { name: "Prescripción del Coach IA" });
  await expect(coach).toBeVisible();
  await expect(coach.getByText(/Guardrail/)).toBeVisible();

  await openView(page, "Coach IA", "Coach IA y evidencia");
  await expect(page.getByRole("region", { name: "Evidencia utilizada" })).toBeVisible();

  await openView(page, "Calendario", "Calendario del plan");
  await waitForViewReady(page);
  await expect(page.locator("main ul button[aria-pressed]")).toHaveCount(28);

  errors.assertNoErrors();
});
