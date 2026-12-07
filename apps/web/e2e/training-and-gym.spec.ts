import { expect, test } from "@playwright/test";
import { openView, selectProfile, trackErrors, waitForViewReady } from "./helpers";

test("today's structured session renders in Entreno for running, hybrid, and rest profiles", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/");

  // demo-optimo: structured running session with HR bands and RPE, no strength Empezar button.
  await selectProfile(page, "demo-optimo");
  await openView(page, "Entreno", "Entrenamiento");
  const todaySection = page.getByRole("region", { name: /^Sesión de hoy/ });
  await expect(todaySection).toBeVisible();
  await expect(todaySection.getByRole("heading", { name: "Carrera", level: 3 })).toBeVisible();
  await expect(todaySection.getByText(/lpm · RPE /).first()).toBeVisible();
  await expect(todaySection.getByRole("button", { name: "Empezar" })).toHaveCount(0);

  // demo-doble: hybrid session with both Carrera and Fuerza plus Empezar button.
  await selectProfile(page, "demo-doble");
  await expect(todaySection).toBeVisible();
  await expect(todaySection.getByRole("heading", { name: "Carrera", level: 3 })).toBeVisible();
  await expect(todaySection.getByRole("heading", { name: "Fuerza", level: 3 })).toBeVisible();
  await expect(todaySection.getByText(/series × /).first()).toBeVisible();
  await expect(todaySection.getByRole("button", { name: "Empezar" })).toBeVisible();

  // demo-fatiga: rest day structured session.
  await selectProfile(page, "demo-fatiga");
  await expect(todaySection).toBeVisible();
  await expect(todaySection.getByText("Hoy toca descansar.")).toBeVisible();

  errors.assertNoErrors();
});

test('Entreno "Empezar" pre-fills live gym without overwriting a session in progress', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await selectProfile(page, "demo-doble");
  await openView(page, "Entreno", "Entrenamiento");

  const todaySection = page.getByRole("region", { name: /^Sesión de hoy/ });
  await expect(todaySection.getByRole("heading", { name: "Fuerza", level: 3 })).toBeVisible();
  // Wait for exercise catalog names to resolve (no raw snake_case id left).
  const strengthItems = todaySection.locator("ul > li > p:first-child");
  await expect(strengthItems.first()).not.toHaveText(/_/);
  const prescribedNames = await strengthItems.allInnerTexts();
  expect(prescribedNames.length).toBeGreaterThan(0);

  // Click Empezar to pre-fill Gimnasio en vivo.
  await todaySection.getByRole("button", { name: "Empezar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gimnasio en vivo");

  for (const name of prescribedNames) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }

  // Edit the first set weight to prove the session is in progress.
  const firstExercise = page.getByRole("region", { name: prescribedNames[0] ?? "" });
  const weightInput = firstExercise.getByLabel("Peso, serie 1");
  await weightInput.fill("77.5");
  await expect(weightInput).toHaveValue("77.5");

  // Go back to Entreno and click Empezar again: must NOT overwrite the in-progress session.
  await openView(page, "Entreno", "Entrenamiento");
  await todaySection.getByRole("button", { name: "Empezar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gimnasio en vivo");

  await expect(page.getByRole("status")).toContainText(
    "Ya hay una sesión en curso: termínala o descártala para empezar la de hoy.",
  );
  await expect(firstExercise.getByLabel("Peso, serie 1")).toHaveValue("77.5");

  errors.assertNoErrors();
});

test("a live gym session survives a page reload and clears when discarded", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await selectProfile(page, "demo-optimo");
  await openView(page, "Gimnasio en vivo", "Gimnasio en vivo");

  // Wait for the exercise catalog to load into the selector, then add the first exercise.
  const addSelect = page.getByLabel("Añadir ejercicio");
  await expect(addSelect.locator("option")).not.toHaveCount(1);
  const firstExerciseOption = addSelect.locator("option").nth(1);
  const exerciseValue = (await firstExerciseOption.getAttribute("value")) ?? "";
  const exerciseName = (await firstExerciseOption.textContent()) ?? "";
  expect(exerciseValue).not.toBe("");
  await addSelect.selectOption(exerciseValue);

  const exerciseSection = page.getByRole("region", { name: exerciseName });
  await expect(exerciseSection).toBeVisible();

  await exerciseSection.getByLabel("Peso, serie 1").fill("80");
  await exerciseSection.getByLabel("Repeticiones, serie 1").fill("8");
  await exerciseSection.getByLabel("Hecho, serie 1").click();
  await expect(exerciseSection.getByLabel("Hecho, serie 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel("Duración (min)").fill("42");

  // Reload the full page and reopen Gimnasio en vivo.
  await page.reload();
  await expect(page.getByText(/Datos del /)).toBeVisible();
  await openView(page, "Gimnasio en vivo", "Gimnasio en vivo");

  const restoredSection = page.getByRole("region", { name: exerciseName });
  await expect(restoredSection).toBeVisible();
  await expect(restoredSection.getByLabel("Peso, serie 1")).toHaveValue("80");
  await expect(restoredSection.getByLabel("Repeticiones, serie 1")).toHaveValue("8");
  await expect(restoredSection.getByLabel("Hecho, serie 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Duración (min)")).toHaveValue("42");

  // Discarding removes the persisted draft across reloads.
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Descartar sesión" }).click();
  await expect(restoredSection).toHaveCount(0);

  await page.reload();
  await expect(page.getByText(/Datos del /)).toBeVisible();
  await openView(page, "Gimnasio en vivo", "Gimnasio en vivo");
  await expect(page.getByRole("region", { name: exerciseName })).toHaveCount(0);

  errors.assertNoErrors();
});

test("4-week training plan calendar renders and updates the selected day", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await selectProfile(page, "demo-optimo");
  await openView(page, "Calendario", "Calendario del plan");
  await waitForViewReady(page);

  for (const weekIndex of [1, 2, 3, 4]) {
    await expect(
      page.getByRole("heading", { level: 2, name: new RegExp(`^Semana ${weekIndex} ·`) }),
    ).toBeVisible();
  }

  const dayButtons = page.locator("main ul button[aria-pressed]");
  await expect(dayButtons).toHaveCount(28);

  const selectedDaySection = page.getByRole("region", { name: "Día seleccionado" });
  const selectedDayHeading = selectedDaySection.getByRole("heading", { level: 2 });
  await expect(selectedDayHeading).toBeVisible();
  const initialDayLabel = (await selectedDayHeading.textContent()) ?? "";

  // Click an unselected day (pinned by index, not aria-pressed) and verify detail panel updates.
  const firstPressed = (await dayButtons.nth(0).getAttribute("aria-pressed")) === "true";
  const otherDay = dayButtons.nth(firstPressed ? 1 : 0);
  await otherDay.click();
  await expect(otherDay).toHaveAttribute("aria-pressed", "true");
  await expect(selectedDayHeading).not.toHaveText(initialDayLabel);

  const summarySection = page.getByRole("region", { name: "Resumen del plan" });
  await expect(summarySection).toBeVisible();
  for (const metric of ["Días con sesión", "Con carrera", "Con fuerza", "Días exigentes"]) {
    await expect(summarySection.getByText(metric, { exact: true })).toBeVisible();
  }

  errors.assertNoErrors();
});
