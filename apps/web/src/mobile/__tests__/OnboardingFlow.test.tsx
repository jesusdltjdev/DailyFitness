import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type PlanPreview as ApiPlanPreview,
  client,
  type PlanPreviewRequest,
} from "../../api/client";
import { PLAN_PREVIEW_NETWORK_ERROR_MESSAGE } from "../data";
import { RaceDateModal } from "../onboarding/RaceDateModal";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function assertNoFreeTextOrEmojis(container: HTMLElement) {
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
  expect((container.textContent ?? "").toLowerCase()).not.toContain("mesociclo");
}

function getStepperState(phone: HTMLElement) {
  const progressbar = within(phone).getByRole("progressbar");
  return {
    now: progressbar.getAttribute("aria-valuenow"),
    max: progressbar.getAttribute("aria-valuemax"),
    segments: progressbar.querySelectorAll("[data-stepper-segment]").length,
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function mockPreviewApi(
  handler: (body: PlanPreviewRequest) => Response | Promise<Response>,
): PlanPreviewRequest[] {
  const requests: PlanPreviewRequest[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    const body = (await request.json()) as PlanPreviewRequest;
    requests.push(body);
    return handler(body);
  });
  client.setConfig({ fetch: globalThis.fetch });
  return requests;
}

const HYBRID_10K_FIXTURE: ApiPlanPreview = {
  start: "2026-12-13",
  goal: "10k",
  race_date: "2027-04-18",
  block_count: 5,
  weeks: [
    { index: 0, start: "2026-12-13", focus: "calibration", volume_factor: 0.85, block: 1 },
    { index: 1, start: "2026-12-20", focus: "build", volume_factor: 1.0, block: 1 },
    { index: 2, start: "2026-12-27", focus: "build", volume_factor: 1.08, block: 1 },
    { index: 3, start: "2027-01-03", focus: "deload", volume_factor: 0.7, block: 1 },
  ],
  days: [
    {
      day: "2026-12-13",
      weekday: "sunday",
      kind: "easy_run",
      zone: "Z2",
      run_minutes: 30,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-14",
      weekday: "monday",
      kind: "strength",
      zone: null,
      run_minutes: 0,
      routine: "full_body_a",
      safety_adjusted: false,
    },
    {
      day: "2026-12-15",
      weekday: "tuesday",
      kind: "easy_run",
      zone: "Z2",
      run_minutes: 35,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-16",
      weekday: "wednesday",
      kind: "quality_run",
      zone: "Z4",
      run_minutes: 35,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-17",
      weekday: "thursday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-18",
      weekday: "friday",
      kind: "strength",
      zone: null,
      run_minutes: 0,
      routine: "full_body_b",
      safety_adjusted: false,
    },
    {
      day: "2026-12-19",
      weekday: "saturday",
      kind: "long_run",
      zone: "Z2",
      run_minutes: 50,
      routine: null,
      safety_adjusted: false,
    },
  ],
  gym_routines: ["full_body_a", "full_body_b"],
  flags: {
    short_notice: false,
    few_days: false,
    safety_adjusted_today: false,
  },
};

const BEGINNER_5K_FIXTURE: ApiPlanPreview = {
  start: "2026-12-13",
  goal: "5k",
  race_date: null,
  block_count: 1,
  weeks: [
    { index: 0, start: "2026-12-13", focus: "calibration", volume_factor: 0.85, block: 1 },
    { index: 1, start: "2026-12-20", focus: "build", volume_factor: 1.0, block: 1 },
    { index: 2, start: "2026-12-27", focus: "build", volume_factor: 1.05, block: 1 },
    { index: 3, start: "2027-01-03", focus: "deload", volume_factor: 0.7, block: 1 },
  ],
  days: [
    {
      day: "2026-12-13",
      weekday: "sunday",
      kind: "easy_run",
      zone: "Z2",
      run_minutes: 25,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-14",
      weekday: "monday",
      kind: "easy_run",
      zone: "Z2",
      run_minutes: 25,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-15",
      weekday: "tuesday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-16",
      weekday: "wednesday",
      kind: "quality_run",
      zone: "Z3",
      run_minutes: 28,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-17",
      weekday: "thursday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-18",
      weekday: "friday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-19",
      weekday: "saturday",
      kind: "long_run",
      zone: "Z2",
      run_minutes: 35,
      routine: null,
      safety_adjusted: false,
    },
  ],
  gym_routines: [],
  flags: {
    short_notice: false,
    few_days: false,
    safety_adjusted_today: false,
  },
};

const ONE_DAY_FEW_DAYS_FIXTURE: ApiPlanPreview = {
  start: "2026-12-13",
  goal: "10k",
  race_date: null,
  block_count: 1,
  weeks: [
    { index: 0, start: "2026-12-13", focus: "calibration", volume_factor: 0.85, block: 1 },
    { index: 1, start: "2026-12-20", focus: "build", volume_factor: 1.0, block: 1 },
    { index: 2, start: "2026-12-27", focus: "build", volume_factor: 1.05, block: 1 },
    { index: 3, start: "2027-01-03", focus: "deload", volume_factor: 0.7, block: 1 },
  ],
  days: [
    {
      day: "2026-12-13",
      weekday: "sunday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-14",
      weekday: "monday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-15",
      weekday: "tuesday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-16",
      weekday: "wednesday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-17",
      weekday: "thursday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-18",
      weekday: "friday",
      kind: "rest",
      zone: null,
      run_minutes: 0,
      routine: null,
      safety_adjusted: false,
    },
    {
      day: "2026-12-19",
      weekday: "saturday",
      kind: "long_run",
      zone: "Z2",
      run_minutes: 40,
      routine: null,
      safety_adjusted: false,
    },
  ],
  gym_routines: [],
  flags: {
    short_notice: false,
    few_days: true,
    safety_adjusted_today: false,
  },
};

const SHORT_NOTICE_10K_FIXTURE: ApiPlanPreview = {
  ...HYBRID_10K_FIXTURE,
  race_date: "2027-01-10",
  block_count: 2,
  weeks: [
    { index: 0, start: "2026-12-13", focus: "calibration", volume_factor: 0.9, block: 1 },
    { index: 1, start: "2026-12-20", focus: "build", volume_factor: 1.0, block: 1 },
    { index: 2, start: "2026-12-27", focus: "build", volume_factor: 1.08, block: 2 },
    { index: 3, start: "2027-01-03", focus: "taper", volume_factor: 0.65, block: 2 },
  ],
  gym_routines: [],
  flags: {
    short_notice: true,
    few_days: false,
    safety_adjusted_today: false,
  },
};

const HEALTH_FITNESS_FIXTURE: ApiPlanPreview = {
  ...BEGINNER_5K_FIXTURE,
  goal: "general_fitness",
  race_date: null,
  block_count: 1,
};

/** Freezes only Date, like VITEST_FAKE_NOW in the test setup: the API source sends the local day. */
function freezeLocalDate(localDateTime: string) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(localDateTime) });
}

describe("OnboardingFlow & CU-07 API integration", () => {
  // The demo day; the copy these tests assert counts weeks from it.
  beforeEach(() => freezeLocalDate("2026-12-05T10:00:00"));
  afterEach(() => vi.useRealTimers());

  it("completes the 8-step walkthrough for intermediate hybrid (10K, 18 abr 2027), calls POST /api/v1/plans/preview, and renders Day-1 + Entreno", async () => {
    const requests = mockPreviewApi(() => jsonResponse(200, HYBRID_10K_FIXTURE));
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    // Step 1: Bienvenida
    expect(within(phone).getByText("Bienvenido a DailyFitness")).toBeDefined();
    expect(getStepperState(phone)).toEqual({ now: "1", max: "8", segments: 8 });
    expect(within(phone).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));

    // Step 2: Enfoque -> Híbrido (Running + Fuerza)
    expect(getStepperState(phone)).toEqual({ now: "2", max: "8", segments: 8 });
    fireEvent.click(within(phone).getByRole("button", { name: /Híbrido \(Running \+ Fuerza\)/i }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 3: Objetivo (shown for hybrid)
    expect(getStepperState(phone)).toEqual({ now: "3", max: "8", segments: 8 });
    expect(within(phone).getByText("¿Qué objetivo quieres preparar?")).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: /10K/i }));

    // Open RaceDateModal from Fecha objetivo row
    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    expect(within(dialog).getByText("Abril 2027")).toBeDefined();
    expect(within(dialog).getByText(/19 semanas · Plan en bloques de 4 semanas/i)).toBeDefined();
    expect(within(dialog).queryByText(/Plazo corto/i)).toBeNull();

    const day18Button = within(dialog).getByRole("button", { name: "Domingo, 18 abr 2027" });
    fireEvent.click(day18Button);
    expect(day18Button.getAttribute("aria-pressed")).toBe("true");
    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar fecha" }));
    expect(within(phone).queryByRole("dialog", { name: "Fecha de la carrera" })).toBeNull();
    expect(within(phone).getByText("18 abr 2027")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 4: Disponibilidad
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("4");
    const tuesdayButton = within(phone).getByRole("button", { name: "Martes (M)" });
    expect(tuesdayButton.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(tuesdayButton);
    expect(tuesdayButton.getAttribute("aria-pressed")).toBe("true");
    expect(within(phone).getByText("5 días/sem")).toBeDefined();
    const gymGroup = within(phone).getByRole("group", { name: "Acceso a gimnasio" });
    expect(within(gymGroup).getByRole("button", { name: "Sí" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 5: Datos básicos
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("5");
    expect(within(phone).getByText("Calibra tu punto de partida")).toBeDefined();
    expect(within(phone).queryByText(/Ritmo semanal/i)).toBeNull();
    fireEvent.click(within(phone).getByRole("button", { name: "Aumentar peso" }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 6: Nivel de running -> Intermedio
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("6");
    fireEvent.click(within(phone).getByRole("button", { name: /Intermedio/i }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 7: Volumen semanal -> 10–25 km/sem
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("7");
    fireEvent.click(within(phone).getByRole("button", { name: /10–25 km\/sem/i }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 8: Permisos y conexiones
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("8");
    const garminSwitch = within(phone).getByRole("switch", {
      name: "Garmin (sincronización manual)",
    });
    expect(garminSwitch.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(garminSwitch);
    expect(garminSwitch.getAttribute("aria-checked")).toBe("true");
    assertNoFreeTextOrEmojis(container);

    // Complete onboarding -> calls POST /api/v1/plans/preview -> State_01_Calibracion_Dia1
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(await within(phone).findByText("Plan inicial · Calibrando")).toBeDefined();
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      focus: "hybrid",
      goal: "10k",
      race_date: "2027-04-18",
      available_days: ["monday", "tuesday", "wednesday", "friday", "saturday"],
      long_run_day: "saturday",
      gym: true,
      runner_level: "intermediate",
      weekly_volume: "10_25",
    });

    expect(
      within(phone).getByText("Hecho con tus respuestas · Se ajustará con tus datos."),
    ).toBeDefined();
    expect(within(phone).getByText("Rodaje suave Z2 · 30 min")).toBeDefined();
    expect(within(phone).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    expect(
      within(rightGuide).getByText(/Objetivo 10K \(18 abr 2027\) · 5 días\/sem/i),
    ).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    // Ver plan switches to Entreno tab with API block count and gym routine
    fireEvent.click(within(phone).getByRole("button", { name: "Ver plan" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phone).getByText(/Objetivo 10K · 18 abr 2027/i)).toBeDefined();
    expect(within(phone).getByText("Bloque 1 de 5 · 10K")).toBeDefined();
    expect(within(phone).getByText(/Gimnasio · Rutina recomendada/i)).toBeDefined();
    expect(within(phone).getAllByText("Cuerpo completo A").length).toBeGreaterThanOrEqual(1);
  });

  it("CU-07 beginner 5K (without gym): sends beginner/5k/gym=false, shows gentle Day-1 run, no strength routines, and only 7 detailed days in 4-week outline", async () => {
    const requests = mockPreviewApi(() => jsonResponse(200, BEGINNER_5K_FIXTURE));
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Objetivo

    fireEvent.click(within(phone).getByRole("button", { name: /5K/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Disponibilidad

    // Confirm gym is No (default for Running)
    const gymGroup = within(phone).getByRole("group", { name: "Acceso a gimnasio" });
    expect(within(gymGroup).getByRole("button", { name: "No" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Datos básicos
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Nivel

    fireEvent.click(within(phone).getByRole("button", { name: /Principiante/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Volumen

    fireEvent.click(within(phone).getByRole("button", { name: /0–10 km\/sem/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Permisos

    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(await within(phone).findByText("Plan inicial · Calibrando")).toBeDefined();
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      focus: "run",
      goal: "5k",
      race_date: null,
      gym: false,
      runner_level: "beginner",
      weekly_volume: "0_10",
    });

    // Day-1 is gentle Z2 25 min run
    expect(within(phone).getByText("Rodaje suave Z2 · 25 min")).toBeDefined();

    // Switch to Entreno: no gym routine card, rolling 3+1 outline
    fireEvent.click(within(phone).getByRole("button", { name: "Ver plan" }));
    expect(within(phone).getByText("Bloque 1 de 1 · 5K")).toBeDefined();
    expect(within(phone).queryByText(/Gimnasio · Rutina recomendada/i)).toBeNull();

    // Open 4-week sheet: verify ONLY 7 detailed days and outline-only for weeks 2-4
    fireEvent.click(within(phone).getByRole("button", { name: /Ver 4 sem/i }));
    const sheet = within(phone).getByRole("dialog", { name: "Plan de 4 semanas" });
    expect(within(sheet).getByText("Semana 1 · Próximos 7 días")).toBeDefined();
    expect(within(sheet).getByText("Siguientes 3 semanas · Solo esquema")).toBeDefined();
    expect(within(sheet).getAllByText(/Solo esquema general/i)).toHaveLength(3);
    expect(within(sheet).getByText("Calidad suave Z3 · 28 min")).toBeDefined();
    expect(within(sheet).getByText("Ritmo controlado suave · Sin series")).toBeDefined();

    const detailedHeading = within(sheet).getByText("Detalle de los 7 días");
    const detailedSection = detailedHeading.closest("section");
    expect(detailedSection).not.toBeNull();
    // 7 detailed day cards inside "Detalle de los 7 días"
    expect(detailedSection?.querySelectorAll(":scope > div").length).toBe(7);
    assertNoFreeTextOrEmojis(container);
  });

  it("CU-07 one day a week: sends 1 available day and displays the 'Pocos días' notice", async () => {
    const requests = mockPreviewApi(() => jsonResponse(200, ONE_DAY_FEW_DAYS_FIXTURE));
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Objetivo
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Disponibilidad

    // Default days are L, X, V, S -> deselect L, X, V to leave only Sábado (1 day/week)
    fireEvent.click(within(phone).getByRole("button", { name: "Lunes (L)" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Miércoles (X)" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Viernes (V)" }));
    expect(within(phone).getByText("1 día/sem")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Datos
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Nivel
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Volumen
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Permisos
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(await within(phone).findByText("Plan inicial · Calibrando")).toBeDefined();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.available_days).toEqual(["saturday"]);
    expect(requests[0]?.long_run_day).toBe("saturday");

    // "Pocos días" notice rendered in Day-1 calibration card
    const notice = within(phone).getByRole("status");
    expect(within(notice).getByText("Pocos días disponibles")).toBeDefined();
    expect(within(notice).getByText(/menos de 3 días por semana/i)).toBeDefined();

    // And also visible in Entreno tab
    fireEvent.click(within(phone).getByRole("button", { name: "Ver plan" }));
    expect(within(phone).getByText(/Pocos días · Prioridad a constancia/i)).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("shows an honest Spanish error state with a retry button (never a fabricated plan) when the API fails, then succeeds on retry", async () => {
    let attempt = 0;
    mockPreviewApi(() => {
      attempt += 1;
      if (attempt === 1) {
        return jsonResponse(503, { detail: "SERVICE_UNAVAILABLE" });
      }
      return jsonResponse(200, BEGINNER_5K_FIXTURE);
    });

    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    for (let step = 2; step <= 7; step += 1) {
      fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));
    }
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    // Honest Spanish error state shown, NO fabricated plan
    const alert = await within(phone).findByRole("alert");
    expect(within(alert).getByText("No se pudo crear tu plan inicial")).toBeDefined();
    expect(within(alert).getByText(PLAN_PREVIEW_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(within(phone).queryByText("Plan inicial · Calibrando")).toBeNull();
    assertNoFreeTextOrEmojis(container);

    // Clicking "Reintentar" retries the API call and succeeds
    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));
    expect(await within(phone).findByText("Plan inicial · Calibrando")).toBeDefined();
    expect(within(phone).queryByRole("alert")).toBeNull();
    expect(attempt).toBe(2);
    assertNoFreeTextOrEmojis(container);
  });

  it("skips Objetivo and Volumen semanal (03c) for Salud general with a 6-segment stepper", async () => {
    const requests = mockPreviewApi(() => jsonResponse(200, HEALTH_FITNESS_FIXTURE));
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Salud general/i }));
    expect(getStepperState(phone)).toEqual({ now: "2", max: "6", segments: 6 });
    expect(within(phone).getByText("Paso 2 de 6")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    expect(getStepperState(phone)).toEqual({ now: "3", max: "6", segments: 6 });
    expect(within(phone).getByText("¿Qué días puedes entrenar?")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Atrás" }));
    expect(getStepperState(phone)).toEqual({ now: "2", max: "6", segments: 6 });

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 3/6
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4/6
    expect(getStepperState(phone)).toEqual({ now: "4", max: "6", segments: 6 });
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5/6
    expect(getStepperState(phone)).toEqual({ now: "5", max: "6", segments: 6 });
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6/6

    expect(getStepperState(phone)).toEqual({ now: "6", max: "6", segments: 6 });
    expect(within(phone).getByText("Permisos y conexiones")).toBeDefined();
    expect(within(phone).queryByText("¿Cuánto corres ahora por semana?")).toBeNull();

    fireEvent.click(within(phone).getByRole("button", { name: "Atrás" }));
    expect(getStepperState(phone)).toEqual({ now: "5", max: "6", segments: 6 });
    expect(within(phone).getByText("¿Cuál es tu nivel de running?")).toBeDefined();
    expect(within(phone).queryByText("¿Cuánto corres ahora por semana?")).toBeNull();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6/6
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(await within(phone).findByText("Plan inicial · Calibrando")).toBeDefined();
    expect(requests[0]).toMatchObject({
      focus: "health",
      goal: "general_fitness",
      race_date: null,
      long_run_day: null,
    });
    expect(within(phone).getByText(/Salud y fitness/i)).toBeDefined();
    expect(within(rightGuide).getByText(/Objetivo Salud y fitness · 4 días\/sem/i)).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("skips Objetivo and Volumen semanal (03c) for Ganar músculo with a 6-segment stepper", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Ganar músculo/i }));
    expect(getStepperState(phone)).toEqual({ now: "2", max: "6", segments: 6 });

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 3/6
    expect(getStepperState(phone)).toEqual({ now: "3", max: "6", segments: 6 });
    const gymGroup = within(phone).getByRole("group", { name: "Acceso a gimnasio" });
    expect(within(gymGroup).getByRole("button", { name: "Sí" }).getAttribute("aria-pressed")).toBe(
      "true",
    );

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4/6
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5/6
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6/6

    expect(getStepperState(phone)).toEqual({ now: "6", max: "6", segments: 6 });
    expect(within(phone).getByText("Permisos y conexiones")).toBeDefined();
    expect(within(phone).queryByText("¿Cuánto corres ahora por semana?")).toBeNull();
    assertNoFreeTextOrEmojis(container);
  });

  it("shows weekly-volume step (03c) and an 8-segment stepper for Running focus", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    expect(getStepperState(phone)).toEqual({ now: "2", max: "8", segments: 8 });

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 3/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 7/8

    expect(getStepperState(phone)).toEqual({ now: "7", max: "8", segments: 8 });
    expect(within(phone).getByText("¿Cuánto corres ahora por semana?")).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("shows Plazo corto notice in RaceDateModal and propagates short_notice flag from API response", async () => {
    mockPreviewApi(() => jsonResponse(200, SHORT_NOTICE_10K_FIXTURE));
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Objetivo (10K)

    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });

    expect(within(dialog).queryByText(/Plazo corto/i)).toBeNull();
    expect(within(dialog).getByText("19 semanas · Plan en bloques de 4 semanas")).toBeDefined();

    const prevMonthButton = within(dialog).getByRole("button", { name: "Mes anterior" });
    fireEvent.click(prevMonthButton);
    fireEvent.click(prevMonthButton);
    fireEvent.click(prevMonthButton);
    expect(within(dialog).getByText("Enero 2027")).toBeDefined();

    fireEvent.click(within(dialog).getByRole("button", { name: "Domingo, 10 ene 2027" }));
    const notice = within(dialog).getByRole("status");
    expect(
      within(notice).getByText("Plazo corto · 5 semanas (mín. recomendado 8 sem)"),
    ).toBeDefined();
    expect(within(notice).getByText("10K · Domingo, 10 ene 2027")).toBeDefined();
    expect(
      within(notice).getByText(/Crearemos tu plan adaptado al tiempo disponible\./i),
    ).toBeDefined();
    expect(
      within(notice).getByText(/Ninguna semana superará el \+10 % de volumen\./i),
    ).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar fecha" }));
    expect(within(phone).queryByRole("dialog", { name: "Fecha de la carrera" })).toBeNull();
    expect(within(phone).getByText("10 ene 2027")).toBeDefined();
    expect(within(phone).getByText("Plazo corto · 5 semanas (mín. 8 sem)")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 7/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 8/8
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(await within(phone).findByText("Plan inicial · Calibrando")).toBeDefined();
    expect(within(phone).getByText("Plazo corto hasta la carrera")).toBeDefined();
    expect(within(phone).getByText(/10 ene 2027/)).toBeDefined();
    expect(within(phone).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("hides Plazo corto notice at exact minimum lead time and supports custom leadTimeLookup seam", () => {
    const onSave = vi.fn();
    const { container, rerender } = render(
      <RaceDateModal
        isOpen
        goal="10k"
        initialRaceDate="2027-01-31"
        onClose={() => {}}
        onSave={onSave}
      />,
    );

    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("8 semanas · Plan en bloques de 4 semanas")).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    rerender(
      <RaceDateModal
        isOpen
        goal="marathon"
        initialRaceDate="2027-01-31"
        onClose={() => {}}
        onSave={onSave}
      />,
    );
    const marathonNotice = screen.getByRole("status");
    expect(
      within(marathonNotice).getByText("Plazo corto · 8 semanas (mín. recomendado 16 sem)"),
    ).toBeDefined();
    expect(
      within(marathonNotice).getByText(/Ninguna semana superará el \+10 % de volumen\./i),
    ).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    const customLookup = vi.fn(() => ({
      goal: "marathon" as const,
      weeksUntilRace: 8,
      minimumWeeks: 12,
      isShortLeadTime: true,
    }));
    rerender(
      <RaceDateModal
        isOpen
        goal="marathon"
        initialRaceDate="2027-01-31"
        leadTimeLookup={customLookup}
        onClose={() => {}}
        onSave={onSave}
      />,
    );
    // The lookup gets the API plan-week count (57 days: 57 // 7 + 1 = 9), not the rounded 8.
    expect(customLookup).toHaveBeenCalledWith("marathon", 9);
    expect(screen.getByText("Plazo corto · 8 semanas (mín. recomendado 12 sem)")).toBeDefined();
  });

  it("saves raceDate = null when toggling Sin fecha inside RaceDateModal", async () => {
    const requests = mockPreviewApi(() =>
      jsonResponse(200, {
        ...BEGINNER_5K_FIXTURE,
        goal: "10k",
        race_date: null,
        block_count: 1,
      } satisfies ApiPlanPreview),
    );
    render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog1 = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    fireEvent.click(within(dialog1).getByRole("button", { name: "Guardar fecha" }));
    expect(within(phone).getByText("18 abr 2027")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog2 = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    fireEvent.click(within(dialog2).getByRole("button", { name: "Sin fecha" }));
    fireEvent.click(within(dialog2).getByRole("button", { name: "Guardar sin fecha" }));

    expect(within(phone).getByText("Sin fecha")).toBeDefined();
    expect(within(phone).queryByText("18 abr 2027")).toBeNull();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 7
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 8
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(await within(phone).findByText("Plan inicial · Calibrando")).toBeDefined();
    expect(requests[0]?.race_date).toBeNull();
    expect(within(rightGuide).queryByText(/18 abr 2027/)).toBeNull();
  });

  it("enforces zero emojis and zero free-text inputs across onboarding and calibration states", async () => {
    mockPreviewApi(() => jsonResponse(200, BEGINNER_5K_FIXTURE));
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    for (let step = 2; step <= 7; step += 1) {
      assertNoFreeTextOrEmojis(container);
      fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));
    }
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));
    await waitFor(() => {
      expect(within(phone).getByText("Plan inicial · Calibrando")).toBeDefined();
    });
    assertNoFreeTextOrEmojis(container);
  });
});

describe("RaceDateModal agrees with the API about today", () => {
  afterEach(() => vi.useRealTimers());

  function renderModal(props: { todayIso: string; initialRaceDate: string | null; goal?: "10k" }) {
    return render(
      <RaceDateModal
        isOpen
        goal={props.goal ?? "10k"}
        initialRaceDate={props.initialRaceDate}
        todayIso={props.todayIso}
        onClose={() => {}}
        onSave={() => {}}
      />,
    );
  }

  function dayButton(name: string): HTMLButtonElement {
    return screen.getByRole("button", { name }) as HTMLButtonElement;
  }

  it("disables today and every earlier day (the API needs race_date > today)", () => {
    renderModal({ todayIso: "2026-12-18", initialRaceDate: "2026-12-20" });
    expect(screen.getByText("Diciembre 2026")).toBeDefined();
    expect(dayButton("Sábado, 5 dic 2026").disabled).toBe(true);
    expect(dayButton("Jueves, 10 dic 2026").disabled).toBe(true);
    expect(dayButton("Viernes, 18 dic 2026").disabled).toBe(true);
    expect(dayButton("Sábado, 19 dic 2026").disabled).toBe(false);
    expect(dayButton("Mes anterior").disabled).toBe(true);
  });

  it("stops at today + 730 days, across the 2028 leap day", () => {
    renderModal({ todayIso: "2026-12-18", initialRaceDate: "2028-12-17" });
    expect(screen.getByText("Diciembre 2028")).toBeDefined();
    expect(dayButton("Domingo, 17 dic 2028").disabled).toBe(false);
    expect(dayButton("Lunes, 18 dic 2028").disabled).toBe(true);
    expect(dayButton("Mes siguiente").disabled).toBe(true);
  });

  it("counts the shown weeks from the given today", () => {
    renderModal({ todayIso: "2026-12-18", initialRaceDate: "2027-04-18" });
    expect(screen.getByText("17 semanas · Plan en bloques de 4 semanas")).toBeDefined();
  });

  it("selects a future default once the canonical race date has passed", () => {
    renderModal({ todayIso: "2027-05-01", initialRaceDate: null });
    expect(screen.getByText("Septiembre 2027")).toBeDefined();
    expect(dayButton("Domingo, 12 sep 2027").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("19 semanas · Plan en bloques de 4 semanas")).toBeDefined();
  });

  it("warns about a short lead exactly when the API shortens the plan (10K, min 8 weeks)", () => {
    // 49 days: rounds to 7 weeks, but the API counts 49 // 7 + 1 = 8 plan weeks: not short.
    const view = renderModal({ todayIso: "2026-12-05", initialRaceDate: "2027-01-23" });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("7 semanas · Plan en bloques de 4 semanas")).toBeDefined();
    view.unmount();

    // 48 days: 7 plan weeks, short.
    renderModal({ todayIso: "2026-12-05", initialRaceDate: "2027-01-22" });
    expect(
      within(screen.getByRole("status")).getByText(
        "Plazo corto · 7 semanas (mín. recomendado 8 sem)",
      ),
    ).toBeDefined();
  });

  it("onboards with the browser's today after the canonical race date has passed", async () => {
    freezeLocalDate("2027-05-02T00:30:00");
    const requests = mockPreviewApi(() => jsonResponse(200, HYBRID_10K_FIXTURE));
    render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar fecha" }));
    for (let step = 4; step <= 8; step += 1) {
      fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));
    }
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    await waitFor(() => expect(requests).toHaveLength(1));
    const [request] = requests;
    expect(request?.today).toBe("2027-05-02");
    expect(request?.race_date).toBe("2027-09-13");
    expect((request?.race_date ?? "") > (request?.today ?? "")).toBe(true);
  });
});
