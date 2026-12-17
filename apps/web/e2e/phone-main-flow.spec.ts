import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  assertClosedInputsAndNoEmojis,
  MOBILE_AI_NOTICE,
  openShowcase,
  testGuide,
  trackErrors,
} from "./helpers";

async function expectStep(phone: Locator, step: number) {
  await expect(phone.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(step));
}

async function assertNoMesocicloJargon(page: Page) {
  const text = (await page.locator("body").textContent()) ?? "";
  expect(text).not.toMatch(/mesociclo/i);
}

async function advanceBriefingToSlide(
  phone: Locator,
  targetSlide: number,
  expectedMaxSlides: number,
) {
  await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
  await expect(phone.getByRole("tablist")).toHaveCount(0);
  const progress = phone.getByRole("progressbar");
  await expect(progress).toHaveAttribute("aria-valuemax", String(expectedMaxSlides));
  for (let slide = 2; slide <= targetSlide; slide += 1) {
    await phone.getByRole("button", { name: "Siguiente" }).click();
    await expect(progress).toHaveAttribute("aria-valuenow", String(slide));
  }
}

type WeekdayKey = "L" | "M" | "X" | "J" | "V" | "S" | "D";
type TodayVariant = "session day" | "rest day";

const WEEKDAY_ORDER: readonly WeekdayKey[] = ["L", "M", "X", "J", "V", "S", "D"];
const WEEKDAY_BY_JS_DAY: readonly WeekdayKey[] = ["D", "L", "M", "X", "J", "V", "S"];
const WEEKDAY_NAME: Record<WeekdayKey, string> = {
  L: "Lunes",
  M: "Martes",
  X: "Miércoles",
  J: "Jueves",
  V: "Viernes",
  S: "Sábado",
  D: "Domingo",
};
// The onboarding starts with these days; the hybrid pass builds on them.
const DEFAULT_DAYS: readonly WeekdayKey[] = ["L", "X", "V", "S"];
const HYBRID_BASE_DAYS: readonly WeekdayKey[] = ["L", "M", "X", "V", "S"];

/** The weekday the browser sends as "today" to the plan preview; the server builds on it. */
async function browserWeekday(page: Page): Promise<WeekdayKey> {
  const jsDay = await page.evaluate(() => new Date().getDay());
  return WEEKDAY_BY_JS_DAY[jsDay] as WeekdayKey;
}

interface Availability {
  days: ReadonlySet<WeekdayKey>;
  longRun: WeekdayKey;
}

/**
 * Availability that makes today a session day (today is offered and is the long-run day) or a
 * rest day (today is not offered) whatever the real weekday is: the plan follows the real date.
 */
function hybridAvailability(variant: TodayVariant, today: WeekdayKey): Availability {
  const days = new Set(HYBRID_BASE_DAYS);
  if (variant === "session day") {
    days.add(today);
    return { days, longRun: today };
  }
  days.delete(today);
  return { days, longRun: today === "S" ? "V" : "S" };
}

async function applyAvailability(phone: Locator, { days, longRun }: Availability) {
  for (const day of WEEKDAY_ORDER) {
    if (days.has(day) !== DEFAULT_DAYS.includes(day)) {
      await phone.getByRole("button", { name: `${WEEKDAY_NAME[day]} (${day})` }).click();
    }
  }
  await expect(phone.getByText(`${days.size} días/sem`)).toBeVisible();
  await phone.getByRole("button", { name: WEEKDAY_NAME[longRun], exact: true }).click();
}

test.describe("Connected phone main flow against live FastAPI + Vite", () => {
  for (const variant of ["session day", "rest day"] as const) {
    test(`onboarding (run short-notice + hybrid normal), 4-week plan preview, and weekly advance with reason chips (today is a ${variant})`, async ({
      page,
    }) => {
      const errors = trackErrors(page);
      const phone = await openShowcase(page, /Onboarding \(8 pasos\)/);
      const next = phone.getByRole("button", { name: "Continuar" });

      // --- Pass 1: Focus "Running", 10K with short-notice race date ("Plazo corto") ---
      await expect(phone.getByText("Bienvenido a DailyFitness")).toBeVisible();
      await expectStep(phone, 1);
      await phone.getByRole("button", { name: "Empezar configuración" }).click();

      await expectStep(phone, 2);
      const runFocusButton = phone.getByRole("button", { name: /^Running / });
      await runFocusButton.click();
      await expect(runFocusButton).toHaveAttribute("aria-pressed", "true");
      await next.click();

      await expectStep(phone, 3);
      await phone.getByRole("button", { name: /^10K / }).click();
      await phone.getByRole("button", { name: /Fecha objetivo/ }).click();
      const shortDateDialog = phone.getByRole("dialog", { name: "Fecha de la carrera" });
      // Navigate from Abril 2027 back to Enero 2027 so 10K lead time is 7 weeks (< 8 sem minimum).
      for (let i = 0; i < 3; i += 1) {
        await shortDateDialog.getByRole("button", { name: "Mes anterior" }).click();
      }
      await expect(shortDateDialog.getByText("Enero 2027")).toBeVisible();
      await shortDateDialog.getByRole("button", { name: "Domingo, 24 ene 2027" }).click();
      await expect(
        shortDateDialog
          .getByRole("status")
          .getByText(/Plazo corto · 7 semanas \(mín\. recomendado 8 sem\)/),
      ).toBeVisible();
      await expect(
        shortDateDialog.getByText("Ninguna semana superará el +10 % de volumen."),
      ).toBeVisible();
      await shortDateDialog.getByRole("button", { name: "Guardar fecha" }).click();
      await expect(shortDateDialog).toHaveCount(0);
      await expect(phone.getByText("Plazo corto · 7 semanas (mín. 8 sem)")).toBeVisible();
      await next.click();

      await expectStep(phone, 4);
      await phone.getByRole("button", { name: "Domingo (D)" }).click();
      await expect(phone.getByText("5 días/sem")).toBeVisible();
      await phone.getByRole("button", { name: "Domingo", exact: true }).click();
      await expect(phone.getByRole("button", { name: "Domingo", exact: true })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      const gymFieldsetRun = phone.getByRole("group", { name: "Acceso a gimnasio" });
      await gymFieldsetRun.getByRole("button", { name: "No", exact: true }).click();
      await expect(gymFieldsetRun.getByRole("button", { name: "No", exact: true })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await next.click();

      await expectStep(phone, 5);
      await next.click();

      await expectStep(phone, 6);
      await phone.getByRole("button", { name: /^Principiante / }).click();
      await next.click();

      await expectStep(phone, 7);
      await phone.getByRole("button", { name: /^0–10 km\/sem / }).click();
      await next.click();

      await expectStep(phone, 8);
      await assertClosedInputsAndNoEmojis(page);
      await assertNoMesocicloJargon(page);

      const shortPreviewPromise = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/v1/plans/preview") &&
          response.request().method() === "POST",
      );
      await phone.getByRole("button", { name: "Crear plan inicial" }).click();
      const shortPreviewRes = await shortPreviewPromise;
      expect(shortPreviewRes.status()).toBe(200);
      const shortPreviewBody = (await shortPreviewRes.json()) as {
        flags: { short_notice: boolean };
        weeks: unknown[];
        days: unknown[];
      };
      expect(shortPreviewBody.flags.short_notice).toBe(true);
      expect(shortPreviewBody.weeks).toHaveLength(4);
      expect(shortPreviewBody.days).toHaveLength(7);

      await expect(phone.getByText("Plan inicial · Calibrando")).toBeVisible();
      await expect(phone.getByText("Plazo corto hasta la carrera")).toBeVisible();
      await expect(phone.getByText(/Sin gimnasio/)).toBeVisible();
      await expect(phone.getByText(MOBILE_AI_NOTICE)).toBeVisible();

      // The server plan follows the real weekday, so today can be a rest day or a session day.
      // Rest day: no "Empezar sesión" and the briefing stays reachable from the same slot.
      // Session day: "Empezar sesión" is the single entry to today's session.
      await expect(
        phone
          .getByRole("button", { name: "Empezar sesión" })
          .or(phone.getByRole("button", { name: "Ver briefing" })),
      ).toHaveCount(1);

      // --- Pass 2: Focus "Híbrido (Running + Fuerza)", 10K without "Plazo corto" ---
      await phone.getByRole("button", { name: "Repetir configuración inicial" }).click();
      await expectStep(phone, 1);
      await phone.getByRole("button", { name: "Empezar configuración" }).click();

      await expectStep(phone, 2);
      const hybridFocusButton = phone.getByRole("button", {
        name: /Híbrido \(Running \+ Fuerza\)/,
      });
      await hybridFocusButton.click();
      await expect(hybridFocusButton).toHaveAttribute("aria-pressed", "true");
      await next.click();

      await expectStep(phone, 3);
      await phone.getByRole("button", { name: /^10K / }).click();
      await phone.getByRole("button", { name: /Fecha objetivo/ }).click();
      const normalDateDialog = phone.getByRole("dialog", { name: "Fecha de la carrera" });
      await expect(normalDateDialog.getByText("Abril 2027")).toBeVisible();
      await normalDateDialog.getByRole("button", { name: "Domingo, 18 abr 2027" }).click();
      await expect(normalDateDialog.getByText(/Plan en bloques de 4 semanas/)).toBeVisible();
      await expect(normalDateDialog.getByText(/Plazo corto/)).toHaveCount(0);
      await normalDateDialog.getByRole("button", { name: "Guardar fecha" }).click();
      await expect(normalDateDialog).toHaveCount(0);
      await expect(phone.getByText("19 semanas · bloques de 4 semanas")).toBeVisible();
      await next.click();

      await expectStep(phone, 4);
      // The server plan follows the real weekday: force today to be a session day or a rest day.
      const availability = hybridAvailability(variant, await browserWeekday(page));
      await applyAvailability(phone, availability);
      const gymFieldsetHybrid = phone.getByRole("group", { name: "Acceso a gimnasio" });
      await gymFieldsetHybrid.getByRole("button", { name: "Sí", exact: true }).click();
      await expect(
        gymFieldsetHybrid.getByRole("button", { name: "Sí", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await next.click();

      await expectStep(phone, 5);
      await next.click();

      await expectStep(phone, 6);
      await phone.getByRole("button", { name: /^Intermedio / }).click();
      await next.click();

      await expectStep(phone, 7);
      await phone.getByRole("button", { name: /^10–25 km\/sem / }).click();
      await next.click();

      await expectStep(phone, 8);
      const hybridPreviewPromise = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/v1/plans/preview") &&
          response.request().method() === "POST",
      );
      await phone.getByRole("button", { name: "Crear plan inicial" }).click();
      const hybridPreviewRes = await hybridPreviewPromise;
      expect(hybridPreviewRes.status()).toBe(200);
      const hybridPreviewBody = (await hybridPreviewRes.json()) as {
        flags: { short_notice: boolean };
        weeks: unknown[];
        days: unknown[];
        gym_routines: string[];
        block_count: number;
      };
      expect(hybridPreviewBody.flags.short_notice).toBe(false);
      expect(hybridPreviewBody.weeks).toHaveLength(4);
      expect(hybridPreviewBody.days).toHaveLength(7);
      expect(hybridPreviewBody.gym_routines.length).toBeGreaterThan(0);
      expect(hybridPreviewBody.block_count).toBeGreaterThanOrEqual(4);

      await expect(phone.getByText("Plan inicial · Calibrando")).toBeVisible();
      await expect(phone.getByText("Plazo corto hasta la carrera")).toHaveCount(0);
      await expect(
        testGuide(page).getByText(
          new RegExp(
            `Objetivo 10K \\(18 abr 2027\\) · ${availability.days.size} días/sem · Gimnasio`,
          ),
        ),
      ).toBeVisible();

      const startSession = phone.getByRole("button", { name: "Empezar sesión" });
      const openBriefing = phone.getByRole("button", { name: "Ver briefing" });
      if (variant === "session day") {
        // Today is the long-run day: "Empezar sesión" is the single entry and opens the running
        // pre-session (never the briefing). Volver returns to the Resumen day-one card.
        await expect(openBriefing).toHaveCount(0);
        await startSession.click();
        await expect(phone.getByTestId("running-pre-session-detail")).toBeVisible();
        await expect(phone.getByTestId("briefing-flow")).toHaveCount(0);
        await phone.getByRole("button", { name: /Volver/ }).click();
      } else {
        // Today is not an available day: there is nothing to start, and the same slot opens the
        // briefing. Closing it returns to the Resumen day-one card.
        await expect(startSession).toHaveCount(0);
        await openBriefing.click();
        await expect(phone.getByTestId("briefing-flow")).toBeVisible();
        await phone.getByRole("button", { name: "Cerrar briefing" }).click();
      }
      await expect(phone.getByTestId("state-01-calibration")).toBeVisible();

      // --- Plan preview (4 weeks, 7 detailed days, blocks, no "mesociclo") ---
      await phone.getByRole("button", { name: "Ver plan" }).click();
      await expect(phone.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();
      await phone.getByRole("button", { name: /Ver 4 sem/ }).click();

      const plan = phone.getByRole("dialog", { name: "Plan de 4 semanas" });
      await expect(plan.getByRole("heading", { name: /Bloque 1 de \d+ · 10K/ })).toBeVisible();
      await expect(plan.getByTestId("monthly-plan-block-strip").getByRole("listitem")).toHaveCount(
        hybridPreviewBody.block_count,
      );
      await expect(plan.getByText("Semana 1 · Próximos 7 días")).toBeVisible();
      await expect(plan.getByText("Siguientes 3 semanas · Solo esquema")).toBeVisible();
      await expect(plan.locator("[data-week-phase]")).toHaveCount(3);
      await expect(plan.getByTestId("monthly-plan-taper-banner")).toBeVisible();
      await expect(plan.getByRole("heading", { name: "Detalle de los 7 días" })).toBeVisible();
      await expect(
        plan.locator("section", { hasText: "Detalle de los 7 días" }).locator("> div"),
      ).toHaveCount(7);
      await assertNoMesocicloJargon(page);
      await assertClosedInputsAndNoEmojis(page);

      // --- «Avanzar semana» (POST /api/v1/plans/advance + reason chips) ---
      const advancePromise = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/v1/plans/advance") &&
          response.request().method() === "POST",
      );
      await plan.getByRole("button", { name: "Avanzar semana" }).click();
      const advanceRes = await advancePromise;
      expect(advanceRes.status()).toBe(200);
      const advanceBody = (await advanceRes.json()) as {
        next_week: { reasons: string[] };
        outline: unknown[];
      };
      expect(advanceBody.next_week.reasons.length).toBeGreaterThan(0);

      const advanceSummary = plan.getByTestId("weekly-advance-summary");
      await expect(advanceSummary).toBeVisible();
      await expect(advanceSummary.getByText(/Avance aplicado ·/)).toBeVisible();
      await expect(advanceSummary.getByText(/Volumen \d+ %/)).toBeVisible();
      const reasonChips = plan.getByTestId("weekly-advance-reason-chip");
      expect(advanceBody.next_week.reasons).toContain("short_history");
      await expect(reasonChips).toHaveCount(advanceBody.next_week.reasons.length);
      await expect(plan.getByText("Poco historial · Sin inventar línea base")).toBeVisible();
      await assertNoMesocicloJargon(page);
      await assertClosedInputsAndNoEmojis(page);
      errors.assertNoErrors();
    });
  }

  test("missed session covers both moved and dropped variants through Elena (demo-inicio)", async ({
    page,
  }) => {
    const errors = trackErrors(page);

    // --- Moved variant (default demo-inicio request -> Thursday moved to Sunday) ---
    const phone = await openShowcase(page, /Elena · Sesión no realizada/);
    await expect(
      testGuide(page).getByText(/Objetivo 5K · Sin fecha · 4 días\/sem · Principiante/),
    ).toBeVisible();

    const movedResponsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/plans/replace-missed") &&
        response.request().method() === "POST",
    );
    await advanceBriefingToSlide(phone, 6, 7);
    const movedResponse = await movedResponsePromise;
    expect(movedResponse.status()).toBe(200);
    const movedBody = (await movedResponse.json()) as { action: string; new_day: string | null };
    expect(movedBody.action).toBe("moved");
    expect(movedBody.new_day).toBe("sunday");

    await expect(phone.getByTestId("missed-session-reallocated")).toBeVisible();
    await expect(phone.getByRole("heading", { name: "Semana reorganizada" })).toBeVisible();
    await expect(phone.getByText("Recolocada · Jueves → Domingo")).toBeVisible();
    await expect(phone.getByText("Rodaje suave Z2 · 30 min pasa al domingo")).toBeVisible();
    await expect(phone.getByText("Tu rutina de gimnasio no cambia.")).toBeVisible();
    await assertNoMesocicloJargon(page);
    await assertClosedInputsAndNoEmojis(page);

    const acceptMovedPromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/daily/decision") && response.request().method() === "POST",
    );
    await phone.getByRole("button", { name: "Entendido" }).click();
    expect((await acceptMovedPromise).status()).toBe(200);
    await expect(
      phone.getByText("Reajuste aceptado: Rodaje suave Z2 · 30 min pasa al domingo."),
    ).toBeVisible();

    // --- Dropped variant (same demo-inicio scenario with no free slot left -> live API drops) ---
    await page.getByRole("button", { name: "Reiniciar sesión" }).click();
    await page.route("**/api/v1/plans/replace-missed", async (route) => {
      const original = route.request().postDataJSON() as Record<string, unknown>;
      await route.continue({
        postData: JSON.stringify({
          ...original,
          available_days: ["tuesday", "thursday", "saturday"],
        }),
      });
    });

    const droppedResponsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/plans/replace-missed") &&
        response.request().method() === "POST",
    );
    await advanceBriefingToSlide(phone, 6, 7);
    const droppedResponse = await droppedResponsePromise;
    expect(droppedResponse.status()).toBe(200);
    const droppedBody = (await droppedResponse.json()) as { action: string; reason: string | null };
    expect(droppedBody.action).toBe("dropped");
    expect(droppedBody.reason).toBe("no_free_slot");

    await expect(phone.getByTestId("missed-session-discarded")).toBeVisible();
    await expect(phone.getByRole("heading", { name: "Descartada, no se acumula" })).toBeVisible();
    await expect(phone.getByText("Sesión del jueves omitida · El plan sigue igual")).toBeVisible();
    await expect(
      phone.getByText(
        "No queda ningún día libre en tu disponibilidad de esta semana sin doblar sesiones.",
      ),
    ).toBeVisible();
    await expect(phone.getByText("Sin apretar la semana")).toBeVisible();
    await expect(phone.getByText("Tu rutina de gimnasio no cambia.")).toBeVisible();
    await assertNoMesocicloJargon(page);
    await assertClosedInputsAndNoEmojis(page);

    const acceptDroppedPromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/daily/decision") && response.request().method() === "POST",
    );
    await phone.getByRole("button", { name: "Entendido" }).click();
    expect((await acceptDroppedPromise).status()).toBe(200);
    await expect(
      phone.getByText("Ajuste confirmado: sesión descartada sin acumular carga."),
    ).toBeVisible();

    await page.unroute("**/api/v1/plans/replace-missed");
    errors.assertNoErrors();
  });

  test("daily decision with safety veto: accept change and decline with alternative (duration, effort, Hecho contra la recomendación)", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const phone = await openShowcase(page, /Sofía · Veto de seguridad/);

    // --- Path A: Coach & Evidence Sheet on Slide 5 (db04b), then Accept with safety veto on Slide 6 (db05) ---
    const prescriptionPromise = page.waitForResponse(
      (response) =>
        response.url().includes("/api/v1/coach/prescribe-demo") &&
        response.request().method() === "POST",
    );
    await advanceBriefingToSlide(phone, 5, 7);
    const prescriptionRes = await prescriptionPromise;
    expect(prescriptionRes.status()).toBe(200);
    const prescriptionBody = (await prescriptionRes.json()) as {
      citations: Array<{ chunk_id: string; source_title: string }>;
      coach_rationale: string;
    };
    expect(prescriptionBody.citations.length).toBeGreaterThan(0);

    const coachCard = phone.getByTestId("coach-recommendation-card");
    await expect(coachCard).toBeVisible();
    await expect(coachCard.getByText(prescriptionBody.coach_rationale)).toBeVisible();
    await coachCard.getByRole("button", { name: "Ver evidencia utilizada" }).click();

    const evidenceSheet = phone.getByRole("dialog", { name: "Evidencia utilizada" });
    await expect(evidenceSheet).toBeVisible();
    await expect(evidenceSheet.getByTestId("evidence-citation-card")).toHaveCount(
      prescriptionBody.citations.length,
    );
    const firstSourceLink = evidenceSheet.locator('a[href^="https://"]').first();
    await expect(firstSourceLink).toBeVisible();
    await expect(evidenceSheet.getByText(/Orientación deportiva, no consejo médico/)).toBeVisible();
    const sheetText = (await evidenceSheet.textContent()) ?? "";
    expect(sheetText).not.toContain("pgvector");
    expect(sheetText).not.toContain("RRF");

    // RF-10: chunk_id and relevance live in a per-citation «Detalles técnicos» disclosure, collapsed by default
    const firstChunkId = prescriptionBody.citations[0]?.chunk_id ?? "";
    const firstDetails = evidenceSheet.getByTestId("evidence-technical-details").first();
    await expect(firstDetails.getByTestId("evidence-chunk-id")).toBeHidden();
    await firstDetails.getByText("Detalles técnicos").click();
    await expect(firstDetails.getByTestId("evidence-chunk-id")).toHaveText(firstChunkId);
    await expect(firstDetails.getByTestId("evidence-relevance")).toHaveText(
      /^Relevancia \d,\d{2}$/,
    );
    await assertClosedInputsAndNoEmojis(page);

    await evidenceSheet.getByRole("button", { name: "Cerrar", exact: true }).click();
    await expect(evidenceSheet).toHaveCount(0);

    // Advance from Coach slide (5) to Decision slide (6)
    await phone.getByRole("button", { name: "Ver entreno de hoy" }).click();
    await expect(phone.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "6");

    await expect(phone.getByText("Cambio propuesto · Seguridad")).toBeVisible();
    await expect(phone.getByRole("heading", { name: "Hoy, mejor suave" })).toBeVisible();
    await expect(phone.getByText("Plan guardado sin cambios: Series 5×800 m")).toBeVisible();
    await expect(phone.getByRole("button", { name: "Mantener plan" })).toHaveCount(0);

    const acceptDecisionPromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/daily/decision") && response.request().method() === "POST",
    );
    await phone.getByRole("button", { name: "Aceptar cambio" }).click();
    const acceptDecisionRes = await acceptDecisionPromise;
    expect(acceptDecisionRes.status()).toBe(200);
    const acceptDecisionBody = (await acceptDecisionRes.json()) as {
      adjusted_by_safety: boolean;
      against_recommendation: boolean;
      stored_plan_changed: boolean;
    };
    expect(acceptDecisionBody.adjusted_by_safety).toBe(true);
    expect(acceptDecisionBody.against_recommendation).toBe(false);
    expect(acceptDecisionBody.stored_plan_changed).toBe(false);

    await expect(phone.getByText("Decisión guardada")).toBeVisible();
    await expect(
      phone.getByText("Cambio aceptado: Rodaje suave Z2 · 30 min. El plan guardado no cambia."),
    ).toBeVisible();
    await phone.getByRole("button", { name: "Ir a Resumen" }).click();
    await expect(phone.getByTestId("briefing-decision-status")).toHaveText(
      "Briefing de hoy · Cambio aceptado",
    );

    // --- Path B: Decline + alternative with duration & effort ("Hecho contra la recomendación") ---
    await page.getByRole("button", { name: "Reiniciar sesión" }).click();
    await advanceBriefingToSlide(phone, 6, 7);
    await phone.getByRole("button", { name: "Hacer otra cosa" }).click();

    const modal = phone.getByTestId("modal-registrar-alternativa");
    await expect(modal).toBeVisible();
    await expect(modal.getByText("Se mantiene el límite de seguridad")).toBeVisible();
    const saveButton = modal.getByRole("button", { name: "Guardar registro" });
    await expect(saveButton).toBeDisabled();

    await modal.getByRole("button", { name: /Fuerza completa de gimnasio/ }).click();
    await expect(modal.getByTestId("alternative-duration-value")).toHaveText("35 min");
    await modal.getByRole("button", { name: "Sumar 5 minutos" }).click();
    await modal.getByRole("button", { name: "Sumar 5 minutos" }).click();
    await expect(modal.getByTestId("alternative-duration-value")).toHaveText("45 min");

    const maxEffortButton = modal.getByRole("button", { name: "Máximo", exact: true });
    await maxEffortButton.click();
    await expect(maxEffortButton).toHaveAttribute("aria-pressed", "true");
    await expect(modal.getByText("Se marcará como «Hecho contra la recomendación».")).toBeVisible();
    await assertClosedInputsAndNoEmojis(page);

    const declineDecisionPromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/daily/decision") && response.request().method() === "POST",
    );
    await saveButton.click();
    const declineDecisionRes = await declineDecisionPromise;
    expect(declineDecisionRes.status()).toBe(200);
    const declineReqBody = declineDecisionRes.request().postDataJSON() as {
      decision: string;
      alternative: string;
      duration_min: number;
      effort: string;
    };
    expect(declineReqBody.decision).toBe("decline");
    expect(declineReqBody.alternative).toBe("full_gym");
    expect(declineReqBody.duration_min).toBe(45);
    expect(declineReqBody.effort).toBe("maximal");

    const declineResBody = (await declineDecisionRes.json()) as {
      adjusted_by_safety: boolean;
      against_recommendation: boolean;
      stored_plan_changed: boolean;
      log: {
        alternative: string;
        duration_min: number;
        effort: string;
        against_recommendation: boolean;
      } | null;
    };
    expect(declineResBody.adjusted_by_safety).toBe(true);
    expect(declineResBody.against_recommendation).toBe(true);
    expect(declineResBody.stored_plan_changed).toBe(false);
    expect(declineResBody.log).toEqual({
      alternative: "full_gym",
      duration_min: 45,
      effort: "maximal",
      against_recommendation: true,
    });

    await expect(modal).toHaveCount(0);
    await expect(phone.getByText("Decisión guardada")).toBeVisible();
    await expect(
      phone.getByText(
        "Actividad registrada contra la recomendación: Fuerza completa de gimnasio (45 min · Esfuerzo Máximo).",
      ),
    ).toBeVisible();
    await expect(phone.getByText("Hecho contra la recomendación", { exact: true })).toBeVisible();

    await phone.getByRole("button", { name: "Ir a Resumen" }).click();
    await expect(phone.getByTestId("briefing-decision-status")).toHaveText(
      "Briefing de hoy · Alternativa registrada",
    );
    await expect(
      testGuide(page).getByText(
        /Actividad registrada contra la recomendación: Fuerza completa de gimnasio \(45 min · Esfuerzo Máximo\)\./,
      ),
    ).toBeVisible();
    await assertNoMesocicloJargon(page);
    errors.assertNoErrors();
  });

  test("API-down state on plan preview (503) shows honest Spanish error without fabricating a plan and recovers on Reintentar", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const phone = await openShowcase(page, /Onboarding \(8 pasos\)/);
    const next = phone.getByRole("button", { name: "Continuar" });

    await phone.getByRole("button", { name: "Empezar configuración" }).click();
    for (let step = 2; step <= 7; step += 1) {
      await next.click();
    }
    await expectStep(phone, 8);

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
    await expect(
      alert.getByText(
        "No pudimos conectar con el servicio de planes. Comprueba que la API esté disponible e inténtalo de nuevo.",
      ),
    ).toBeVisible();
    await expect(
      alert.getByText("No se ha mostrado ningún plan provisional sin respuesta del servidor."),
    ).toBeVisible();
    await expect(alert.getByRole("button", { name: "Reintentar" })).toBeVisible();
    await expect(phone.getByText("Plan inicial · Calibrando")).toHaveCount(0);
    await expect(phone.getByRole("dialog", { name: "Plan de 4 semanas" })).toHaveCount(0);

    const retryPromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/plans/preview") && response.request().method() === "POST",
    );
    await alert.getByRole("button", { name: "Reintentar" }).click();
    expect((await retryPromise).status()).toBe(200);

    await expect(phone.getByText("Plan inicial · Calibrando")).toBeVisible();
    await assertClosedInputsAndNoEmojis(page);
    await assertNoMesocicloJargon(page);
    expect(pageErrors, "unexpected uncaught page errors").toEqual([]);
  });

  test("Resumen ring centers only the score number (bbox across fonts/sizes) and Daily Briefing fits zero-scroll in the 390x844 phone frame", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });

    const phone = await openShowcase(page);
    await expect(phone.getByTestId("fitness-score-value")).toBeVisible();

    // 1. Resumen ring: number only inside circle, state in aria-label & external badge, centered across fonts/sizes
    const ring = phone.getByTestId("fitness-score-ring");
    await expect(ring).toHaveText("88");
    await expect(ring).toHaveAttribute("aria-label", "Estado físico: 88 sobre 100, Óptimo");
    await expect(phone.getByTestId("fitness-status-badge")).toHaveText("Óptimo");

    const fontCases = [
      { family: "system-ui, sans-serif", size: "22px" },
      { family: "Arial, sans-serif", size: "28px" },
      { family: "Georgia, serif", size: "34px" },
      { family: "monospace", size: "26px" },
    ];
    for (const fc of fontCases) {
      const delta = await page.evaluate(({ family, size }) => {
        const ringEl = document.querySelector<HTMLElement>('[data-testid="fitness-score-ring"]');
        const valEl = document.querySelector<HTMLElement>('[data-testid="fitness-score-value"]');
        if (!ringEl || !valEl) throw new Error("Missing fitness ring elements");
        valEl.style.fontFamily = family;
        valEl.style.fontSize = size;
        const r = ringEl.getBoundingClientRect();
        const v = valEl.getBoundingClientRect();
        return {
          dx: Math.abs(r.left + r.width / 2 - (v.left + v.width / 2)),
          dy: Math.abs(r.top + r.height / 2 - (v.top + v.height / 2)),
        };
      }, fc);
      expect(delta.dx, `horizontal centering for ${fc.family} ${fc.size}`).toBeLessThanOrEqual(1);
      expect(delta.dy, `vertical centering for ${fc.family} ${fc.size}`).toBeLessThanOrEqual(1);
    }

    // 2. Daily Briefing: every slide across all 4 demo profiles fits with zero vertical scroll
    const demoScenarios = [
      { label: /Carlos · Atleta híbrido/, expectedSlides: 8 },
      { label: /Sofía · Veto de seguridad/, expectedSlides: 7 },
      { label: /Marcos · Cambio moderado/, expectedSlides: 7 },
      { label: /Elena · Sesión no realizada/, expectedSlides: 7 },
    ] as const;

    const selector = page.getByLabel("Selector de escenarios demo");
    for (const sc of demoScenarios) {
      await selector.getByRole("button", { name: sc.label }).click();
      await expect(phone.getByTestId("fitness-score-ring")).toBeVisible();
      await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();

      const progress = phone.getByRole("progressbar");
      await expect(progress).toHaveAttribute("aria-valuemax", String(sc.expectedSlides));

      for (let slide = 1; slide <= sc.expectedSlides; slide += 1) {
        await expect(progress).toHaveAttribute("aria-valuenow", String(slide));
        const slideId = await phone.getByTestId("briefing-flow").getAttribute("data-slide");
        if (slideId === "db04b") {
          await expect(phone.getByTestId("coach-recommendation-card")).toBeVisible();
        }
        const overflow = await page.evaluate(() => {
          const viewport = document.querySelector<HTMLElement>(
            '[data-testid="briefing-slide-viewport"]',
          );
          if (!viewport) throw new Error("Missing briefing-slide-viewport");
          return viewport.scrollHeight - viewport.clientHeight;
        });
        expect(
          overflow,
          `zero scroll required on ${sc.label.source} slide ${slide} (${slideId})`,
        ).toBeLessThanOrEqual(0);
        if (slide < sc.expectedSlides) {
          await phone.getByRole("button", { name: "Siguiente" }).click();
        }
      }

      await phone.getByRole("button", { name: "Cerrar briefing" }).click();
      await expect(phone.getByRole("tablist")).toBeVisible();
    }

    errors.assertNoErrors();
  });
});
