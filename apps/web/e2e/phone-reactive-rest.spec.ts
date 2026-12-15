import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { assertClosedInputsAndNoEmojis, openShowcase, selectTab, trackErrors } from "./helpers";

const REST_TITLE = "Día de descanso total";

interface RecalculateResponseBody {
  as_of: string;
  plan_variant: "planned_workout" | "total_rest";
  nutrition: {
    kcal_today: number;
    carbs_g: number;
    protein_g: number;
    fat_g: number;
  };
}

function formatKcalEs(value: number): string {
  return new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(Math.round(value));
}

async function advanceBriefingToSlide(phone: Locator, targetSlide: number) {
  await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
  await expect(phone.getByRole("tablist")).toHaveCount(0);
  const progress = phone.getByRole("progressbar");
  for (let slide = 2; slide <= targetSlide; slide += 1) {
    await phone.getByRole("button", { name: "Siguiente" }).click();
    await expect(progress).toHaveAttribute("aria-valuenow", String(slide));
  }
}

async function clickAndWaitRecalculate(
  page: Page,
  button: Locator,
  expectedUserId: string,
  expectedVariant: "total_rest" | "planned_workout",
): Promise<RecalculateResponseBody> {
  const responsePromise = page.waitForResponse(
    (res) =>
      res.url().endsWith("/api/v1/nutrition/recalculate") && res.request().method() === "POST",
  );
  await button.click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const reqBody = response.request().postDataJSON() as {
    user_id: string;
    plan_variant: string;
  };
  expect(reqBody).toEqual({
    user_id: expectedUserId,
    plan_variant: expectedVariant,
  });
  const body = (await response.json()) as RecalculateResponseBody;
  expect(body.plan_variant).toBe(expectedVariant);
  return body;
}

const PROFILES = [
  {
    userId: "demo-optimo",
    scenarioLabel: /Carlos · Atleta híbrido/,
    decisionSlide: 7,
  },
  {
    userId: "demo-doble",
    scenarioLabel: /Marcos · Cambio moderado/,
    decisionSlide: 6,
  },
] as const;

for (const profile of PROFILES) {
  test(`CU-05 phone: postpone and restore today's session (${profile.userId})`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const phone = await openShowcase(page, profile.scenarioLabel);

    // Precondition: active session on Resumen (not a rest day).
    const resumenTitle = phone.getByTestId("resumen-today-title");
    await expect(resumenTitle).toBeVisible();
    await expect(resumenTitle).not.toHaveText(REST_TITLE);
    const plannedTitle = (await resumenTitle.textContent()) ?? "";

    // Open Briefing and postpone to total rest via POST /api/v1/nutrition/recalculate.
    await advanceBriefingToSlide(phone, profile.decisionSlide);
    const postponeBtn = phone.getByRole("button", { name: "Posponer / Descanso" });
    await expect(postponeBtn).toBeVisible();

    const restBody = await clickAndWaitRecalculate(page, postponeBtn, profile.userId, "total_rest");
    const restKcalLabel = formatKcalEs(restBody.nutrition.kcal_today);
    const restCarbsLabel = `${Math.round(restBody.nutrition.carbs_g)} g`;

    await expect(phone.getByTestId("reactive-rest-title")).toHaveText(REST_TITLE);
    await expect(phone.getByTestId("reactive-rest-nutrition")).toContainText(
      `${restKcalLabel} kcal`,
    );
    await expect(phone.getByRole("button", { name: "Restaurar sesión" })).toBeVisible();
    await assertClosedInputsAndNoEmojis(page);

    // Confirm Resumen and Nutrición reflect Día de descanso total and the recalculated budget.
    await phone.getByRole("button", { name: "Ir a Resumen" }).click();
    await expect(phone.getByTestId("resumen-today-title")).toHaveText(REST_TITLE);
    await expect(phone.getByTestId("briefing-decision-status")).toHaveText(
      `Briefing de hoy · ${REST_TITLE}`,
    );

    await selectTab(phone, "Nutrición");
    const budgetCard = phone.getByTestId("nutrition-budget-card");
    const fuelingCard = phone.getByTestId("nutrition-fueling-card");
    await expect(budgetCard).toContainText(`${restKcalLabel} kcal`);
    await expect(budgetCard).toContainText("Entreno +0");
    await expect(budgetCard).toContainText(restCarbsLabel);
    await expect(fuelingCard).toContainText(REST_TITLE);
    await expect(fuelingCard).toContainText("Día de descanso: sin combustible de entreno.");
    const restBudgetText = (await budgetCard.textContent()) ?? "";

    // Restore session through the same stateless endpoint from Nutrición.
    const restoreBtn = phone.getByRole("button", { name: "Restaurar sesión" });
    const plannedBody = await clickAndWaitRecalculate(
      page,
      restoreBtn,
      profile.userId,
      "planned_workout",
    );
    expect(plannedBody.nutrition.kcal_today).toBeGreaterThan(restBody.nutrition.kcal_today);
    expect(plannedBody.nutrition.carbs_g).toBeGreaterThan(restBody.nutrition.carbs_g);

    const plannedKcalLabel = formatKcalEs(plannedBody.nutrition.kcal_today);
    const plannedCarbsLabel = `${Math.round(plannedBody.nutrition.carbs_g)} g`;
    await expect(budgetCard).not.toHaveText(restBudgetText);
    await expect(budgetCard).toContainText(`${plannedKcalLabel} kcal`);
    await expect(budgetCard).toContainText(plannedCarbsLabel);
    await expect(fuelingCard).not.toContainText("Día de descanso: sin combustible de entreno.");

    // Day label reverts to the original planned session on Resumen.
    await selectTab(phone, "Resumen");
    await expect(phone.getByTestId("resumen-today-title")).toHaveText(plannedTitle);
    await assertClosedInputsAndNoEmojis(page);

    // Re-entering Briefing shows Posponer / Descanso again.
    await advanceBriefingToSlide(phone, profile.decisionSlide);
    await expect(phone.getByRole("button", { name: "Posponer / Descanso" })).toBeVisible();
    errors.assertNoErrors();
  });
}

test("CU-05 phone: shows honest Spanish error and recovers via Reintentar when recalculate fails", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const phone = await openShowcase(page, /Carlos · Atleta híbrido/);
  await advanceBriefingToSlide(phone, 7);

  let failOnce = true;
  await page.route("**/api/v1/nutrition/recalculate", async (route) => {
    if (failOnce) {
      failOnce = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ detail: "SERVICE_UNAVAILABLE" }),
      });
      return;
    }
    await route.continue();
  });

  await phone.getByRole("button", { name: "Posponer / Descanso" }).click();
  const alert = phone.getByTestId("nutrition-recalculate-error");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("No se pudo recalcular la nutrición");
  await expect(phone.getByTestId("reactive-rest-title")).toHaveCount(0);

  const retryResponse = page.waitForResponse(
    (res) =>
      res.url().endsWith("/api/v1/nutrition/recalculate") && res.request().method() === "POST",
  );
  await alert.getByRole("button", { name: "Reintentar" }).click();
  expect((await retryResponse).status()).toBe(200);

  await expect(phone.getByTestId("reactive-rest-title")).toHaveText(REST_TITLE);
  await expect(phone.getByTestId("nutrition-recalculate-error")).toHaveCount(0);
  await assertClosedInputsAndNoEmojis(page);
  expect(pageErrors, "unexpected uncaught page errors").toEqual([]);
});
