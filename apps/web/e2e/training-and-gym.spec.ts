import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  assertClosedInputsAndNoEmojis,
  MOBILE_AI_NOTICE,
  openShowcase,
  selectTab,
  testGuide,
  trackErrors,
} from "./helpers";

async function expectStep(phone: Locator, step: number) {
  await expect(phone.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(step));
}

test("8-step onboarding calls POST /api/v1/plans/preview and ends in Day-1 calibration", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page, /Onboarding \(8 pasos\)/);
  const next = phone.getByRole("button", { name: "Continuar" });

  await expect(phone.getByText("Bienvenido a DailyFitness")).toBeVisible();
  await expectStep(phone, 1);
  await phone.getByRole("button", { name: "Empezar configuración" }).click();

  await expectStep(phone, 2);
  await phone.getByRole("button", { name: /Híbrido \(Running \+ Fuerza\)/ }).click();
  await next.click();

  await expectStep(phone, 3);
  await phone.getByRole("button", { name: /10K/ }).click();
  await phone.getByRole("button", { name: /Fecha objetivo/ }).click();
  const dateDialog = phone.getByRole("dialog", { name: "Fecha de la carrera" });
  await dateDialog.getByRole("button", { name: "Domingo, 18 abr 2027" }).click();
  await dateDialog.getByRole("button", { name: "Guardar fecha" }).click();
  await expect(dateDialog).toHaveCount(0);
  await next.click();

  await expectStep(phone, 4);
  await phone.getByRole("button", { name: "Martes (M)" }).click();
  await expect(phone.getByText("5 días/sem")).toBeVisible();
  await next.click();

  await expectStep(phone, 5);
  await next.click();
  await expectStep(phone, 6);
  await phone.getByRole("button", { name: /Intermedio/ }).click();
  await next.click();
  await expectStep(phone, 7);
  await phone.getByRole("button", { name: /10–25 km\/sem/ }).click();
  await next.click();
  await expectStep(phone, 8);
  await assertClosedInputsAndNoEmojis(page);

  const previewResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/plans/preview") && response.request().method() === "POST",
  );
  await phone.getByRole("button", { name: "Crear plan inicial" }).click();
  const previewResponse = await previewResponsePromise;
  expect(previewResponse.status()).toBe(200);

  await expect(phone.getByText("Plan inicial · Calibrando")).toBeVisible();
  await expect(phone.getByText(MOBILE_AI_NOTICE)).toBeVisible();
  await expect(
    testGuide(page).getByText(/Objetivo 10K \(18 abr 2027\) · 5 días\/sem/),
  ).toBeVisible();

  await phone.getByRole("button", { name: "Ver plan" }).click();
  await expect(phone.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();
  await phone.getByRole("button", { name: /Ver 4 sem/ }).click();
  const plan = phone.getByRole("dialog", { name: "Plan de 4 semanas" });
  await expect(plan.getByText("Semana 1 · Próximos 7 días")).toBeVisible();
  await expect(plan.getByText("Siguientes 3 semanas · Solo esquema")).toBeVisible();
  errors.assertNoErrors();
});

test("onboarding shows honest Spanish error state with retry when plans preview API fails", async ({
  page,
}) => {
  const phone = await openShowcase(page, /Onboarding \(8 pasos\)/);
  const next = phone.getByRole("button", { name: "Continuar" });

  await phone.getByRole("button", { name: "Empezar configuración" }).click();
  for (let step = 2; step <= 7; step += 1) {
    await next.click();
  }

  let failOnce = true;
  await page.route("**/api/v1/plans/preview", async (route) => {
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

  await phone.getByRole("button", { name: "Crear plan inicial" }).click();
  const alert = phone.getByRole("alert");
  await expect(alert.getByText("No se pudo crear tu plan inicial")).toBeVisible();
  await expect(phone.getByText("Plan inicial · Calibrando")).toHaveCount(0);

  await alert.getByRole("button", { name: "Reintentar" }).click();
  await expect(phone.getByText("Plan inicial · Calibrando")).toBeVisible();
  await assertClosedInputsAndNoEmojis(page);
});

test("safety veto never offers Mantener plan and calls POST /api/v1/daily/decision on alternative against the veto", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page, /Sofía · Veto de seguridad/);

  await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
  await expect(phone.getByRole("tablist")).toHaveCount(0);
  const progress = phone.getByRole("progressbar");
  await expect(progress).toHaveAttribute("aria-valuemax", "7");
  for (let slide = 2; slide <= 6; slide += 1) {
    await phone.getByRole("button", { name: "Siguiente" }).click();
    await expect(progress).toHaveAttribute("aria-valuenow", String(slide));
  }

  await expect(phone.getByText("Cambio propuesto · Seguridad")).toBeVisible();
  await expect(phone.getByText("Plan guardado sin cambios: Series 5×800 m")).toBeVisible();
  await expect(phone.getByRole("button", { name: "Mantener plan" })).toHaveCount(0);

  await phone.getByRole("button", { name: "Hacer otra cosa" }).click();
  const dialog = phone.getByRole("dialog", { name: "Registrar otra actividad" });
  await expect(dialog.getByText("Se mantiene el límite de seguridad")).toBeVisible();
  const save = dialog.getByRole("button", { name: "Guardar registro" });
  await expect(save).toBeDisabled();
  await dialog.getByRole("button", { name: /Fuerza completa de gimnasio/ }).click();

  const decisionResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/daily/decision") && response.request().method() === "POST",
  );
  await save.click();
  const decisionResponse = await decisionResponsePromise;
  expect(decisionResponse.status()).toBe(200);

  await expect(dialog).toHaveCount(0);
  await expect(phone.getByText("Hecho contra la recomendación")).toBeVisible();
  await expect(phone.getByText(/El límite de seguridad de hoy sigue siendo/)).toBeVisible();

  await phone.getByRole("button", { name: "Ir a Resumen" }).click();
  await expect(phone.getByRole("tablist")).toBeVisible();
  await expect(phone.getByTestId("briefing-decision-status")).toHaveText(
    "Briefing de hoy · Alternativa registrada",
  );
  await expect(testGuide(page).getByText(/Cambios en esta sesión \(1\)/)).toBeVisible();
  errors.assertNoErrors();
});

test("missed session slide calls POST /api/v1/plans/replace-missed and recovers from 503 via Reintentar", async ({
  page,
}) => {
  const phone = await openShowcase(page, /Elena · Sesión no realizada/);
  await expect(testGuide(page).getByText(/Objetivo 5K · Sin fecha/)).toBeVisible();

  let failOnce = true;
  await page.route("**/api/v1/plans/replace-missed", async (route) => {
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

  await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
  const progress = phone.getByRole("progressbar");
  for (let slide = 2; slide <= 6; slide += 1) {
    await phone.getByRole("button", { name: "Siguiente" }).click();
    await expect(progress).toHaveAttribute("aria-valuenow", String(slide));
  }

  const alert = phone.getByRole("alert");
  await expect(alert.getByText("Error al consultar el reajuste")).toBeVisible();
  await expect(phone.getByTestId("missed-session-reallocated")).toHaveCount(0);

  const retryResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/plans/replace-missed") &&
      response.request().method() === "POST",
  );
  await alert.getByRole("button", { name: "Reintentar" }).click();
  const retryResponse = await retryResponsePromise;
  expect(retryResponse.status()).toBe(200);

  await expect(phone.getByTestId("missed-session-reallocated")).toBeVisible();
  await expect(phone.getByText("Recolocada · Jueves → Domingo")).toBeVisible();
  await expect(phone.getByText("Tu rutina de gimnasio no cambia.")).toBeVisible();
  await assertClosedInputsAndNoEmojis(page);
});

test("Tab_03b Live Gym logs a session with a closed sRPE", async ({ page }) => {
  const errors = trackErrors(page);
  const phone = await openShowcase(page);
  await selectTab(phone, "Entreno");

  await phone.getByRole("button", { name: "Ir a la sesión 2 de 2" }).click();
  await phone.getByRole("button", { name: "Empezar entrenamiento" }).click();
  const live = phone.getByTestId("live-gym-view");
  await expect(live.getByRole("heading", { name: "Tren Superior A" })).toBeVisible();
  await expect(live.getByTestId("live-gym-progress")).toHaveText("0/16 series");

  await live.getByRole("button", { name: "Completar serie 1 de Press de banca con barra" }).click();
  await expect(live.getByTestId("live-gym-progress")).toHaveText("1/16 series");
  await assertClosedInputsAndNoEmojis(page);

  await live.getByRole("button", { name: "Finalizar" }).click();
  const finish = phone.getByRole("dialog", { name: "Finalizar entrenamiento" });
  await finish.getByRole("button", { name: "8", exact: true }).click();
  await finish.getByRole("button", { name: "Guardar sesión" }).click();

  await expect(live).toHaveCount(0);
  const summary = phone.getByTestId("post-gym-summary-detail");
  await expect(summary).toBeVisible();
  await expect(summary.getByText(/sRPE 8/)).toBeVisible();
  await summary.getByRole("button", { name: "Volver a Entreno" }).click();

  await expect(phone.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();
  await expect(phone.getByText("sRPE 8", { exact: true })).toBeVisible();
  await expect(testGuide(page).getByText(/Gimnasio completado: Tren Superior A/)).toBeVisible();
  errors.assertNoErrors();
});
