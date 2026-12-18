import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type DailyDecision as ApiDailyDecision,
  type DailyPrescription as ApiDailyPrescription,
  type NutritionRecalculation as ApiNutritionRecalculation,
  client,
  type DailyDecisionRequest,
  type RecalculateRequest,
  type ReplaceMissed,
} from "../../api/client";
import { STORY_SLIDE_DURATION_MS } from "../briefing/BriefingFlow";
import { BRIEFING_AI_NOTICE } from "../briefing/briefingModel";
import {
  DAILY_DECISION_NETWORK_ERROR_MESSAGE,
  DEMO_DASHBOARD_FIXTURES,
  NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE,
  REACTIVE_REST_TITLE,
  SCENARIO_TO_DEMO_USER_ID,
} from "../data";
import { mockStoreReducer } from "../MockStoreContext";
import { CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import { ShowcaseShell } from "../ShowcaseShell";
import { createScenarioProfile } from "../scenarios";
import { DEFAULT_SETTINGS_PREFS, type MockStoreState, type ScenarioId } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  cleanup();
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const MOVED_MISSED_RESPONSE: ReplaceMissed = {
  action: "moved",
  missed: { weekday: "thursday", kind: "easy_run", minutes: 30 },
  new_day: "sunday",
  reason: null,
  sessions: [
    { weekday: "tuesday", kind: "strength", minutes: 40 },
    { weekday: "saturday", kind: "long_run", minutes: 45 },
    { weekday: "sunday", kind: "easy_run", minutes: 30 },
  ],
};

const SAMPLE_PRESCRIPTION_RESPONSE: ApiDailyPrescription = {
  prescription_date: "2026-12-05",
  plan_variant: "planned_workout",
  source_mode: "precalculated",
  decision_status: "maintain_plan",
  discipline: "running",
  session_title: "Rodaje suave en Z2",
  duration_min: 30,
  target_intensity: "Z2 aeróbica",
  max_allowed_zone: "Z2",
  safety_flags: [],
  workout_blocks: [],
  training_session: {
    run_segments: [],
    strength_exercises: [],
    mobility_min: 0,
    session_date: "2026-12-05",
    discipline: "running",
    session_kind: "easy_run",
    title: "Rodaje suave en Z2",
    decision_status: "maintain_plan",
    safety_flags: [],
    parts: ["running"],
    duration_min: 30,
  },
  nutrition_snapshot: {
    kcal_today: 2450,
    protein_g: 150,
    carbs_g: 310,
    fat_g: 68,
    pre_workout_cho_g_range: [20, 40],
    planned_intra_cho_g_per_h_range: [0, 0],
    post_workout_cho_g_range: [30, 50],
    post_workout_pro_g: 30,
    reds_floor_triggered: false,
  },
  physiology_snapshot: {
    fitness_score: 86,
    hrv_status: "optimal",
    z_score_today: 0.2,
    rhr_delta_bpm: 0,
    sleep_hours_today: 7.6,
    acwr: 1.05,
    acwr_status: "optimal",
    monotony_7d: 1.1,
    last_session_rpe: 5,
    post_session_rating: 4,
    history_days: 14,
  },
  citations: [
    {
      chunk_id: "intensidad-polarizada-ensayo/la-base-suave",
      source_title: "Distribución de intensidades en deportes de resistencia",
      section_title: "La base suave",
      excerpt: "Rodar en Z2 consolida la base aeróbica sin disparar el ACWR.",
      rrf_score: 0.031,
      cosine_similarity: 0.85,
      references: [
        {
          pmid: "24550842",
          citation: "Stöggl T, Sperlich B. Front Physiol. 2014;5:33",
          doi: "10.3389/fphys.2014.00033",
        },
      ],
    },
  ],
  coach_rationale: "La carga reciente y la recuperación respaldan mantener el rodaje aeróbico hoy.",
  ai_disclaimer: "Generado por IA · Orientación deportiva, no consejo médico",
  llm_provider: "local_openai_compatible",
  llm_model: "fixture-coach",
  template_keys: ["optimal_quality_running"],
  from_fallback: false,
};

function buildRecalculateResponse(body: RecalculateRequest): ApiNutritionRecalculation {
  const isRest = body.plan_variant === "total_rest";
  const isDoble = body.user_id === "demo-doble";
  const kcalBase = isDoble ? 2040 : 1820;
  const kcalToday = isRest ? kcalBase : isDoble ? 2610 : 2310;
  const carbsG = isRest ? (isDoble ? 218 : 194) : isDoble ? 360 : 302;
  return {
    as_of: "2026-12-05",
    plan_variant: body.plan_variant,
    nutrition: {
      bmr_kcal: isDoble ? 1420 : 1310,
      kcal_base: kcalBase,
      kcal_base_goal: kcalBase,
      weekly_bank_adj_kcal: 0,
      kcal_reds_floor: kcalBase - 220,
      kcal_today: kcalToday,
      reds_floor_triggered: false,
      protein_g: isDoble ? 142 : 124,
      carbs_g: carbsG,
      fat_g: isDoble ? 68 : 60,
      pre_workout_cho_g_range: isRest ? [0, 0] : [50, 75],
      planned_intra_cho_g_per_h_range: [0, 0],
      requires_glucose_fructose_mix: false,
      post_workout_cho_g_range: isRest ? [0, 0] : [45, 65],
      post_workout_pro_g: isRest ? 0 : 28,
      delivery_mode: "pre_session_plan_only",
    },
  };
}

function stubBriefingApis(
  decisionHandler?: (body: DailyDecisionRequest) => Response | Promise<Response>,
  recalculateHandler?: (body: RecalculateRequest) => Response | Promise<Response>,
) {
  const decisionRequests: DailyDecisionRequest[] = [];
  const dashboardByUserId = new Map(
    (Object.keys(SCENARIO_TO_DEMO_USER_ID) as Array<keyof typeof SCENARIO_TO_DEMO_USER_ID>).map(
      (scenarioId) => [SCENARIO_TO_DEMO_USER_ID[scenarioId], DEMO_DASHBOARD_FIXTURES[scenarioId]],
    ),
  );
  const recalculateRequests: RecalculateRequest[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    if (request.url.includes("/prescription") || request.url.includes("/coach/prescribe")) {
      return jsonResponse(200, SAMPLE_PRESCRIPTION_RESPONSE);
    }
    const dashboardMatch = request.url.match(/\/api\/v1\/users\/([^/]+)\/dashboard$/);
    if (dashboardMatch) {
      const userId = dashboardMatch[1] as keyof typeof SCENARIO_TO_DEMO_USER_ID | string;
      const fixture = dashboardByUserId.get(
        userId as (typeof SCENARIO_TO_DEMO_USER_ID)[keyof typeof SCENARIO_TO_DEMO_USER_ID],
      );
      return fixture ? jsonResponse(200, fixture) : jsonResponse(404, { detail: "NOT_FOUND" });
    }
    if (request.url.endsWith("/api/v1/plans/replace-missed")) {
      return jsonResponse(200, MOVED_MISSED_RESPONSE);
    }
    if (request.url.endsWith("/api/v1/nutrition/recalculate")) {
      const body = (await request.json()) as RecalculateRequest;
      recalculateRequests.push(body);
      if (recalculateHandler) {
        return recalculateHandler(body);
      }
      return jsonResponse(200, buildRecalculateResponse(body));
    }
    if (request.url.endsWith("/api/v1/daily/decision")) {
      const body = (await request.json()) as DailyDecisionRequest;
      decisionRequests.push(body);
      if (decisionHandler) {
        return decisionHandler(body);
      }
      const hasVeto = (body.safety_flags ?? []).includes("MODULATE_TO_Z2");
      const proposedKind =
        hasVeto && (body.saved_kind === "interval_run" || body.saved_kind === "quality_run")
          ? "easy_run"
          : body.saved_kind;
      const against = Boolean(hasVeto && body.alternative === "full_gym");
      const response: ApiDailyDecision = {
        saved_kind: body.saved_kind,
        proposed_kind: proposedKind,
        adjusted_by_safety: proposedKind !== body.saved_kind,
        against_recommendation: against,
        log:
          body.alternative &&
          body.duration_min !== undefined &&
          body.duration_min !== null &&
          body.effort
            ? {
                alternative: body.alternative,
                duration_min: body.duration_min,
                effort: body.effort,
                against_recommendation: against,
              }
            : null,
        stored_plan_changed: false,
      };
      return jsonResponse(200, response);
    }
    return jsonResponse(404, { detail: "NOT_FOUND" });
  });
  client.setConfig({ fetch: globalThis.fetch });
  return { decisionRequests, recalculateRequests };
}

function assertGuardrails(container: HTMLElement) {
  const text = container.textContent ?? "";
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(text)).toBe(false);
  expect(text).not.toContain("(Readiness)");
}

function openBriefing(scenarioId: ScenarioId) {
  const view = render(<ShowcaseShell initialScenarioId={scenarioId} />);
  const phone = screen.getByTestId("phone-frame");
  fireEvent.click(within(phone).getByRole("button", { name: "Briefing de hoy" }));
  return { ...view, phone };
}

function progress(phone: HTMLElement) {
  return within(phone).getByRole("progressbar");
}

function goToSlide(phone: HTMLElement, slideNumber: number) {
  while (Number(progress(phone).getAttribute("aria-valuenow")) < slideNumber) {
    fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
  }
}

function createState(scenarioId: ScenarioId): MockStoreState {
  const profile = createScenarioProfile(scenarioId);
  return {
    activeScenarioId: scenarioId,
    activeTab: "resumen",
    activeOverlay: "briefing",
    briefingStartSlide: null,
    activeDetail: null,
    profile,
    baseNutrition: structuredClone(profile.nutrition),
    nutritionGoalMode: "cut",
    weightEntries: [],
    sessionLogs: [],
    todayIso: CANONICAL_MOCK_DATE_ISO,
    settingsPrefs: structuredClone(DEFAULT_SETTINGS_PREFS),
    dashboard: null,
    dashboardStatus: "idle",
    dashboardError: null,
    onboardingStatus: "idle",
    onboardingError: null,
    missedSessionStatus: "idle",
    missedSessionError: null,
    dailyDecisionStatus: "idle",
    dailyDecisionError: null,
    prescription: null,
    prescriptionStatus: "idle",
    prescriptionError: null,
    isRestMode: false,
    nutritionRecalculateStatus: "idle",
    nutritionRecalculateError: null,
    nutritionRecalculateLastVariant: null,
  };
}

describe("BriefingFlow (Penpot-aligned DB_01–DB_06b + CU-09/CU-10 API + Stories + Swipe)", () => {
  it("walks hybrid_optimal through DB_01 to DB_06b in full-screen immersive mode with MuscleMap and nutrition", async () => {
    const { decisionRequests } = stubBriefingApis();
    const { container, phone } = openBriefing("hybrid_optimal");

    // Full-screen immersive mode: bottom tab bar is hidden during briefing
    expect(within(phone).queryByRole("tablist")).toBeNull();
    expect(progress(phone).getAttribute("aria-valuemax")).toBe("8");
    expect(within(phone).getAllByTestId("briefing-segment")).toHaveLength(8);

    // DB_01
    expect(within(phone).getByText("Buenos días, Carlos")).toBeDefined();
    expect(within(phone).getByText("Sábado, 5 de diciembre")).toBeDefined();
    expect(within(phone).getByText("Fitness Score")).toBeDefined();
    const week = within(phone).getByRole("list", { name: "Semana actual" });
    expect(within(week).getAllByRole("listitem")).toHaveLength(7);
    expect(week.querySelector('[aria-current="date"]')?.textContent).toBe("S5");
    expect(
      (within(phone).getByRole("button", { name: "Anterior" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    assertGuardrails(container);

    // DB_02
    fireEvent.click(within(phone).getByRole("button", { name: "Comenzar resumen" }));
    expect(within(phone).getByRole("heading", { name: "Sueño de anoche" })).toBeDefined();
    expect(within(phone).getByText(/7 h 48 m/)).toBeDefined();
    expect(within(phone).getByRole("img", { name: "Fases del sueño" })).toBeDefined();

    // DB_03
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar a Variabilidad" }));
    expect(within(phone).getByText("68")).toBeDefined();
    expect(within(phone).getByText("49")).toBeDefined();
    expect(within(phone).getByRole("img", { name: "Evolución VHR 7 días" })).toBeDefined();

    // DB_04
    fireEvent.click(within(phone).getByRole("button", { name: "Estado de entrenamiento" }));
    expect(within(phone).getByRole("heading", { name: "Estado general" })).toBeDefined();
    expect(within(phone).getByText("Predisposición")).toBeDefined();
    expect(within(phone).getByText("Estado de entrenamiento")).toBeDefined();
    expect(within(phone).getByText("Foco de carga · 4 semanas")).toBeDefined();
    assertGuardrails(container);

    // DB_04b (Coach recommendation & Evidence Sheet entry on its own zero-scroll slide)
    fireEvent.click(within(phone).getByRole("button", { name: "Ver análisis del Coach" }));
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("5");
    expect(within(phone).getByTestId("briefing-coach-slide")).toBeDefined();
    expect(await within(phone).findByTestId("coach-recommendation-card")).toBeDefined();
    expect(within(phone).getByRole("button", { name: "Ver evidencia utilizada" })).toBeDefined();
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();

    // DB_05a
    fireEvent.click(within(phone).getByRole("button", { name: "Ver entreno de hoy" }));
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("6");
    expect(within(phone).getByText("Rodaje aeróbico Z2 · 40 min")).toBeDefined();
    expect(within(phone).getByRole("img", { name: "Perfil de zonas de la sesión" })).toBeDefined();
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: "Ver sesión de gimnasio" }));

    // DB_05b (Gym with Frontal + Posterior SVG MuscleMap)
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("7");
    expect(within(phone).getByRole("heading", { name: "Tren Superior A" })).toBeDefined();
    expect(
      within(phone).getByRole("img", { name: "Mapa muscular frontal y posterior" }),
    ).toBeDefined();
    const exercisesCard = within(phone).getByTestId("db05b-exercises-card");
    expect(within(exercisesCard).getByText("Press de banca con barra")).toBeDefined();
    expect(phone.textContent).not.toContain("Puedes elegir otra en vivo");
    expect(phone.textContent?.toLowerCase()).not.toContain("mesociclo");
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    expect(within(phone).getByRole("button", { name: "Posponer / Descanso" })).toBeDefined();
    assertGuardrails(container);

    // Accepting session calls POST /api/v1/daily/decision and advances cleanly to Slide 8 (DB_06b)
    fireEvent.click(within(phone).getByRole("button", { name: "Aceptar sesión" }));
    await waitFor(() => {
      expect(progress(phone).getAttribute("aria-valuenow")).toBe("8");
    });
    expect(decisionRequests).toEqual([
      {
        saved_kind: "double_run_strength",
        safety_flags: [],
        decision: "accept",
      },
    ]);
    expect(within(phone).getByTestId("db06b-nutrition-gym")).toBeDefined();
    expect(within(phone).getByText(/Sesión aceptada/)).toBeDefined();
    expect(within(phone).getByText("Foco proteína")).toBeDefined();
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    assertGuardrails(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Ir a Resumen" }));
    expect(within(phone).getByRole("tablist")).toBeDefined();
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Sesión aceptada",
    );
  });

  it("closes the briefing with the close button, restores tab bar, and keeps decision pending", async () => {
    stubBriefingApis();
    const { phone } = openBriefing("hybrid_optimal");
    expect(within(phone).queryByRole("tablist")).toBeNull();
    fireEvent.click(within(phone).getByRole("button", { name: "Cerrar briefing" }));
    expect(within(phone).getByRole("tablist")).toBeDefined();
    expect((await within(phone).findByTestId("briefing-decision-status")).textContent).toBe(
      "Briefing de hoy · Pendiente",
    );
  });

  it("fatigue_veto: accept under veto calls decideDaily, preserves stored plan, and advances to DB_06a", async () => {
    const { decisionRequests } = stubBriefingApis();
    const { container, phone } = openBriefing("fatigue_veto");
    expect(progress(phone).getAttribute("aria-valuemax")).toBe("7");
    goToSlide(phone, 6);

    expect(within(phone).getByText("Cambio propuesto · Seguridad")).toBeDefined();
    expect(within(phone).getByText("Rodaje suave Z2 · 30 min")).toBeDefined();
    expect(within(phone).getByText("Plan guardado sin cambios: Series 5×800 m")).toBeDefined();
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    expect(within(phone).queryByRole("button", { name: "Mantener plan" })).toBeNull();
    expect(within(phone).getByRole("button", { name: "Hacer otra cosa" })).toBeDefined();
    assertGuardrails(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Aceptar cambio" }));
    await waitFor(() => {
      expect(progress(phone).getAttribute("aria-valuenow")).toBe("7");
    });
    expect(decisionRequests).toEqual([
      {
        saved_kind: "interval_run",
        safety_flags: ["MODULATE_TO_Z2"],
        decision: "accept",
      },
    ]);
    expect(within(phone).getByTestId("db06a-nutrition-run")).toBeDefined();
    expect(
      within(phone).getByText(
        /Cambio aceptado: Rodaje suave Z2 · 30 min\. El plan guardado no cambia\./,
      ),
    ).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Ir a Resumen" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Cambio aceptado",
    );
    expect(within(phone).getByText("Plan guardado sin cambios: Series 5×800 m")).toBeDefined();
  });

  it("fatigue_veto: decline + easy_run_z2 logs closed option in memory without against-recommendation tag", async () => {
    const { decisionRequests } = stubBriefingApis();
    const { container, phone } = openBriefing("fatigue_veto");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");
    goToSlide(phone, 6);

    fireEvent.click(within(phone).getByRole("button", { name: "Hacer otra cosa" }));
    const dialog = within(phone).getByRole("dialog", { name: "Registrar otra actividad" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Rodaje suave Z2/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Sumar 5 minutos" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Sumar 5 minutos" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Medio" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar registro" }));

    await waitFor(() => {
      expect(within(phone).queryByRole("dialog")).toBeNull();
    });
    expect(decisionRequests).toEqual([
      {
        saved_kind: "interval_run",
        safety_flags: ["MODULATE_TO_Z2"],
        decision: "decline",
        alternative: "easy_run_z2",
        duration_min: 40,
        effort: "moderate",
      },
    ]);
    expect(within(phone).queryByText("Hecho contra la recomendación")).toBeNull();
    expect(
      within(phone).getByText(
        /El límite de seguridad de hoy sigue siendo Rodaje suave Z2 · 30 min/,
      ),
    ).toBeDefined();
    expect(
      within(rightGuide).getByText(/Rodaje suave Z2 \(40 min · Esfuerzo Medio\)/),
    ).toBeDefined();
    assertGuardrails(container);
  });

  it("fatigue_veto: decline + full_gym marks Hecho contra la recomendación without lifting the cap", async () => {
    const { decisionRequests } = stubBriefingApis();
    const { container, phone } = openBriefing("fatigue_veto");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");
    goToSlide(phone, 6);

    fireEvent.click(within(phone).getByRole("button", { name: "Hacer otra cosa" }));
    const dialog = within(phone).getByRole("dialog", { name: "Registrar otra actividad" });
    expect(within(dialog).getByText("Se mantiene el límite de seguridad")).toBeDefined();
    expect(within(dialog).getByText(/Hecho contra la recomendación · Por encima/)).toBeDefined();
    assertGuardrails(container);

    const save = within(dialog).getByRole("button", { name: "Guardar registro" });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole("button", { name: /Fuerza completa de gimnasio/ }));
    expect(
      within(dialog).getByText("Se marcará como «Hecho contra la recomendación»."),
    ).toBeDefined();
    fireEvent.click(save);

    await waitFor(() => {
      expect(within(phone).queryByRole("dialog")).toBeNull();
    });
    expect(decisionRequests).toEqual([
      {
        saved_kind: "interval_run",
        safety_flags: ["MODULATE_TO_Z2"],
        decision: "decline",
        alternative: "full_gym",
        duration_min: 35,
        effort: "demanding",
      },
    ]);
    expect(within(phone).getByText("Hecho contra la recomendación")).toBeDefined();
    expect(
      within(phone).getByText(
        /El límite de seguridad de hoy sigue siendo Rodaje suave Z2 · 30 min/,
      ),
    ).toBeDefined();
    expect(within(rightGuide).getByText(/Cambios en esta sesión \(1\)/)).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Ir a Resumen" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Alternativa registrada",
    );
    expect(within(phone).getByText("Hecho contra la recomendación")).toBeDefined();
  });

  it("fatigue_veto: shows honest Spanish error with Reintentar when decideDaily fails on accept and inside modal", async () => {
    let attempts = 0;
    stubBriefingApis((body) => {
      attempts += 1;
      if (attempts === 1 || attempts === 3) {
        return jsonResponse(503, { detail: "SERVICE_UNAVAILABLE" });
      }
      const against = body.alternative === "full_gym";
      return jsonResponse(200, {
        saved_kind: body.saved_kind,
        proposed_kind: "easy_run",
        adjusted_by_safety: true,
        against_recommendation: against,
        log:
          body.alternative &&
          body.duration_min !== undefined &&
          body.duration_min !== null &&
          body.effort
            ? {
                alternative: body.alternative,
                duration_min: body.duration_min,
                effort: body.effort,
                against_recommendation: against,
              }
            : null,
        stored_plan_changed: false,
      } satisfies ApiDailyDecision);
    });

    const { phone } = openBriefing("fatigue_veto");
    goToSlide(phone, 6);

    // First failure: Accept under veto -> stays on slide 6 with honest Spanish alert
    fireEvent.click(within(phone).getByRole("button", { name: "Aceptar cambio" }));
    const errorBox = await within(phone).findByTestId("daily-decision-error");
    expect(within(errorBox).getByText(DAILY_DECISION_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("6");

    // Retry succeeds -> advances to slide 7
    fireEvent.click(within(errorBox).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => {
      expect(progress(phone).getAttribute("aria-valuenow")).toBe("7");
    });

    // Go back to slide 6 and verify modal error + retry
    fireEvent.click(within(phone).getByRole("button", { name: "Anterior" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Hacer otra cosa" }));
    const dialog = within(phone).getByRole("dialog", { name: "Registrar otra actividad" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Fuerza completa de gimnasio/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar registro" }));

    const modalAlert = await within(dialog).findByTestId("daily-decision-modal-error");
    expect(within(modalAlert).getByText(DAILY_DECISION_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(within(phone).getByRole("dialog")).toBeDefined();

    fireEvent.click(within(modalAlert).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => {
      expect(within(phone).queryByRole("dialog")).toBeNull();
    });
    expect(within(phone).getByText("Hecho contra la recomendación")).toBeDefined();
  });

  it("fatigue_veto: cancelling the alternative sheet logs nothing", () => {
    const { phone } = openBriefing("fatigue_veto");
    goToSlide(phone, 6);
    fireEvent.click(within(phone).getByRole("button", { name: "Hacer otra cosa" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Cancelar" }));
    expect(within(phone).queryByRole("dialog")).toBeNull();
    expect(within(phone).getByRole("button", { name: "Aceptar cambio" })).toBeDefined();
  });

  it("moderate_change: shows Sin veto de seguridad and sends decline without alternative to keep the plan", async () => {
    const { decisionRequests } = stubBriefingApis();
    const { container, phone } = openBriefing("moderate_change");
    goToSlide(phone, 6);

    expect(within(phone).getByText("Sin veto de seguridad")).toBeDefined();
    expect(within(phone).getByText("Plan original")).toBeDefined();
    const original = within(phone).getByText("Series 4×1.000 m a ritmo umbral");
    expect(original.className).not.toContain("line-through");
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    assertGuardrails(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Mantener plan" }));
    await waitFor(() => {
      expect(
        within(phone).getByText(/Plan mantenido: Series 4×1.000 m a ritmo umbral/),
      ).toBeDefined();
    });
    expect(decisionRequests).toEqual([
      {
        saved_kind: "interval_run",
        safety_flags: [],
        decision: "decline",
      },
    ]);
    fireEvent.click(within(phone).getByRole("button", { name: "Ir a Resumen" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Plan mantenido",
    );
  });

  it("moderate_change: accepts the moderated proposal via decideDaily", async () => {
    const { decisionRequests } = stubBriefingApis();
    const { phone } = openBriefing("moderate_change");
    goToSlide(phone, 6);
    fireEvent.click(within(phone).getByRole("button", { name: "Aceptar cambio" }));
    await waitFor(() => {
      expect(
        within(phone).getByText(/Cambio aceptado: Rodaje aeróbico Z2–Z3 · 35 min/),
      ).toBeDefined();
    });
    expect(decisionRequests).toEqual([
      {
        saved_kind: "interval_run",
        safety_flags: [],
        decision: "accept",
      },
    ]);
  });

  it("missed_session: explains re-placement from API without cramming or paying back volume", async () => {
    stubBriefingApis();
    const { container, phone } = openBriefing("missed_session");
    goToSlide(phone, 6);

    await waitFor(() => {
      expect(within(phone).getByText("Semana reorganizada")).toBeDefined();
    });
    expect(within(phone).getByText(/Solo en tu disponibilidad elegida/)).toBeDefined();
    expect(within(phone).getByText(/Nunca juntamos dos sesiones para compensar/)).toBeDefined();
    expect(within(phone).getByText(/El volumen perdido no se recupera/)).toBeDefined();
    expect(within(phone).getByText("Tu rutina de gimnasio no cambia.")).toBeDefined();
    expect(phone.textContent?.toLowerCase()).not.toContain("mesociclo");
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    expect(within(phone).queryByRole("button", { name: "Mantener plan" })).toBeNull();
    assertGuardrails(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Entendido" }));
    await waitFor(() => {
      expect(within(phone).getByText(/Reajuste aceptado/)).toBeDefined();
    });
  });

  it("missed_session: Ver plan opens the Entreno tab", async () => {
    stubBriefingApis();
    const { phone } = openBriefing("missed_session");
    goToSlide(phone, 6);
    await waitFor(() => {
      expect(within(phone).getByTestId("missed-session-reallocated")).toBeDefined();
    });
    fireEvent.click(within(phone).getByRole("button", { name: "Ver plan" }));
    const entreno = within(phone).getByRole("tab", { name: "Entreno" });
    expect(entreno.getAttribute("aria-selected")).toBe("true");
  });

  it("stories timer auto-advances data slides DB_01->DB_04 and pauses automatically on Slide 5", () => {
    vi.useFakeTimers();
    const { phone } = openBriefing("fatigue_veto");

    expect(progress(phone).getAttribute("aria-valuenow")).toBe("1");
    expect(within(phone).getByTestId("briefing-active-fill").getAttribute("data-animated")).toBe(
      "true",
    );

    act(() => {
      vi.advanceTimersByTime(STORY_SLIDE_DURATION_MS + 50);
    });
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("2");

    // Advance straight through DB_02, DB_03, DB_04 -> lands on DB_05
    for (let step = 0; step < 3; step += 1) {
      act(() => {
        vi.advanceTimersByTime(STORY_SLIDE_DURATION_MS + 50);
      });
    }
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("5");
    expect(within(phone).getByTestId("briefing-active-fill").getAttribute("data-animated")).toBe(
      "false",
    );

    // Waiting longer on Slide 5 must NOT auto-advance past decision slide
    act(() => {
      vi.advanceTimersByTime(STORY_SLIDE_DURATION_MS * 2);
    });
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("5");
  });

  it("supports horizontal pointer swipe gestures left and right", () => {
    const { phone } = openBriefing("fatigue_veto");
    const flow = within(phone).getByTestId("briefing-flow");

    expect(progress(phone).getAttribute("aria-valuenow")).toBe("1");

    // Swipe left (dx = -80) -> advances to slide 2
    fireEvent.pointerDown(flow, { clientX: 260, clientY: 320 });
    expect(flow.getAttribute("data-paused")).toBe("true");
    fireEvent.pointerUp(flow, { clientX: 180, clientY: 325 });
    expect(flow.getAttribute("data-paused")).toBe("false");
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("2");

    // Swipe right (dx = +80) -> returns to slide 1
    fireEvent.pointerDown(flow, { clientX: 120, clientY: 320 });
    fireEvent.pointerUp(flow, { clientX: 200, clientY: 322 });
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("1");
  });

  it("CU-05 postponed state (hybrid_optimal / demo-optimo): Posponer / Descanso calls recalculate API and updates briefing, Resumen, and Nutrición", async () => {
    const { recalculateRequests } = stubBriefingApis();
    const { container, phone } = openBriefing("hybrid_optimal");
    goToSlide(phone, 7);

    fireEvent.click(within(phone).getByRole("button", { name: "Posponer / Descanso" }));
    await waitFor(() => {
      expect(within(phone).getByTestId("reactive-rest-title").textContent).toBe(
        REACTIVE_REST_TITLE,
      );
    });
    expect(recalculateRequests).toEqual([{ user_id: "demo-optimo", plan_variant: "total_rest" }]);
    expect(within(phone).getByTestId("reactive-rest-nutrition").textContent).toContain(
      "1.820 kcal",
    );
    expect(within(phone).getByTestId("reactive-rest-nutrition").textContent).toContain("194 g CH");
    expect(within(phone).getByRole("button", { name: "Restaurar sesión" })).toBeDefined();
    assertGuardrails(container);

    // Close to Resumen: day label and briefing status reflect Día de descanso total
    fireEvent.click(within(phone).getByRole("button", { name: "Ir a Resumen" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      `Briefing de hoy · ${REACTIVE_REST_TITLE}`,
    );
    expect(within(phone).getByTestId("resumen-today-title").textContent).toBe(REACTIVE_REST_TITLE);

    // Switch to Nutrición tab: budget kcal, Entreno +0, and removed workout fueling reflect API response
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });
    fireEvent.click(within(tablist).getByRole("tab", { name: "Nutrición" }));
    const budget = within(phone).getByTestId("nutrition-budget-card");
    expect(budget.textContent).toContain("1.820 kcal");
    expect(budget.textContent).toContain("Entreno +0");
    expect(budget.textContent).toContain("194 g");
    const fueling = within(phone).getByTestId("nutrition-fueling-card");
    expect(fueling.textContent).toContain(REACTIVE_REST_TITLE);
    expect(fueling.textContent).toContain("Día de descanso: sin combustible de entreno.");
    assertGuardrails(container);
  });

  it("CU-05 restored state (moderate_change / demo-doble): postpones then restores session via recalculate API", async () => {
    const { recalculateRequests } = stubBriefingApis();
    const { container, phone } = openBriefing("moderate_change");
    goToSlide(phone, 6);

    expect(within(phone).getByRole("heading", { name: "Hoy, algo más suave" })).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: "Posponer / Descanso" }));
    await waitFor(() => {
      expect(within(phone).getByTestId("reactive-rest-title").textContent).toBe(
        REACTIVE_REST_TITLE,
      );
    });
    expect(recalculateRequests).toEqual([{ user_id: "demo-doble", plan_variant: "total_rest" }]);

    // Restore directly from Briefing
    fireEvent.click(within(phone).getByRole("button", { name: "Restaurar sesión" }));
    await waitFor(() => {
      expect(within(phone).getByRole("heading", { name: "Hoy, algo más suave" })).toBeDefined();
    });
    expect(recalculateRequests).toEqual([
      { user_id: "demo-doble", plan_variant: "total_rest" },
      { user_id: "demo-doble", plan_variant: "planned_workout" },
    ]);
    expect(within(phone).getByRole("button", { name: "Posponer / Descanso" })).toBeDefined();

    // Verify Nutrición tab reflects restored API kcal/carbs and fueling
    fireEvent.click(within(phone).getByRole("button", { name: "Cerrar briefing" }));
    expect(within(phone).getByTestId("resumen-today-title").textContent).toBe(
      "Rodaje aeróbico Z2–Z3 · 35 min",
    );
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });
    fireEvent.click(within(tablist).getByRole("tab", { name: "Nutrición" }));
    const budget = within(phone).getByTestId("nutrition-budget-card");
    expect(budget.textContent).toContain("2.610 kcal");
    expect(budget.textContent).toContain("360 g");
    const fueling = within(phone).getByTestId("nutrition-fueling-card");
    expect(fueling.textContent).toContain("50–75 g CH");
    expect(fueling.textContent).toContain("28 g P + 45–65 g CH");
    assertGuardrails(container);
  });

  it("CU-05 error state: shows honest Spanish error with Reintentar without mutating state when API fails", async () => {
    let attempts = 0;
    stubBriefingApis(undefined, (body) => {
      attempts += 1;
      if (attempts === 1) {
        return jsonResponse(503, { detail: "SERVICE_UNAVAILABLE" });
      }
      return jsonResponse(200, buildRecalculateResponse(body));
    });

    const { container, phone } = openBriefing("hybrid_optimal");
    goToSlide(phone, 7);

    fireEvent.click(within(phone).getByRole("button", { name: "Posponer / Descanso" }));
    const alert = await within(phone).findByTestId("nutrition-recalculate-error");
    expect(within(alert).getByText("No se pudo recalcular la nutrición")).toBeDefined();
    expect(within(alert).getByText(NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(within(phone).queryByTestId("reactive-rest-title")).toBeNull();
    expect(within(phone).getByRole("heading", { name: "Tren Superior A" })).toBeDefined();
    assertGuardrails(container);

    // Retry succeeds and enters reactive rest
    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => {
      expect(within(phone).getByTestId("reactive-rest-title").textContent).toBe(
        REACTIVE_REST_TITLE,
      );
    });
    expect(within(phone).queryByTestId("nutrition-recalculate-error")).toBeNull();
  });
});

describe("mockStoreReducer safety veto guard", () => {
  it("rejects DECIDE_BRIEFING kept_plan when hasSafetyVeto is true", () => {
    const state = createState("fatigue_veto");
    expect(state.profile.briefing.hasSafetyVeto).toBe(true);
    const next = mockStoreReducer(state, { type: "DECIDE_BRIEFING", decision: "kept_plan" });
    expect(next).toBe(state);
    expect(next.profile.briefing.decision).toBe("pending");
    expect(next.sessionLogs).toHaveLength(0);
  });

  it("logs an against-veto alternative without changing the prescribed cap or the week", () => {
    const state = createState("fatigue_veto");
    const next = mockStoreReducer(state, {
      type: "LOG_ALTERNATIVE_ACTIVITY",
      activityId: "gym_light_35",
    });
    expect(next.profile.briefing.decision).toBe("logged_alternative");
    expect(next.profile.briefing.proposedTitle).toBe(state.profile.briefing.proposedTitle);
    expect(next.profile.briefing.storedPlanTitle).toBe(state.profile.briefing.storedPlanTitle);
    expect(next.profile.week1Days).toBe(state.profile.week1Days);
    expect(next.sessionLogs[0]?.againstRecommendation).toBe(true);
    expect(next.sessionLogs[0]?.category).toBe("alternative");

    const stillGuarded = mockStoreReducer(next, { type: "DECIDE_BRIEFING", decision: "kept_plan" });
    expect(stillGuarded).toBe(next);
  });

  it("does not tag an alternative within the cap as against the recommendation", () => {
    const next = mockStoreReducer(createState("fatigue_veto"), {
      type: "LOG_ALTERNATIVE_ACTIVITY",
      activityId: "mobility_20",
    });
    expect(next.sessionLogs[0]?.againstRecommendation).toBe(false);
  });

  it("allows kept_plan without a safety veto", () => {
    const next = mockStoreReducer(createState("moderate_change"), {
      type: "DECIDE_BRIEFING",
      decision: "kept_plan",
    });
    expect(next.profile.briefing.decision).toBe("kept_plan");
  });
});
