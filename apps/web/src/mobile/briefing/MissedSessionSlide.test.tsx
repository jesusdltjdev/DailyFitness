import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type DailyDecision as ApiDailyDecision,
  type DailyPrescription as ApiDailyPrescription,
  client,
  type DropReason,
  type ReplaceMissed,
  type ReplaceMissedRequest,
} from "../../api/client";
import {
  DROP_REASON_COPY,
  MISSED_SESSION_NETWORK_ERROR_MESSAGE,
  mapApiReplaceMissedToAdjustment,
  mockDataSource,
} from "../data";
import { MockStoreProvider } from "../MockStoreContext";
import { ShowcaseShell } from "../ShowcaseShell";
import {
  createScenarioProfile,
  DEMO_INICIO_MISSED_SESSION_REQUEST,
  DISCARDED_MISSED_SESSION_DETAIL,
} from "../scenarios";
import { MissedSessionSlide } from "./BriefingDecisionSlides";
import { BriefingFlow } from "./BriefingFlow";
import { BRIEFING_AI_NOTICE } from "./briefingModel";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function assertGuardrails(container: HTMLElement) {
  const text = container.textContent ?? "";
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(text.toLowerCase()).not.toContain("mesociclo");
  expect(EMOJI_PATTERN.test(text)).toBe(false);
  // Decision B6: manual move comes later, never tell the user to move sessions manually now.
  expect(text.toLowerCase()).not.toContain("mueve cualquier sesión manualmente");
}

const MOVED_FIXTURE: ReplaceMissed = {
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

function buildDroppedFixture(reason: DropReason): ReplaceMissed {
  return {
    action: "dropped",
    missed: { weekday: "thursday", kind: "easy_run", minutes: 30 },
    new_day: null,
    reason,
    sessions: [
      { weekday: "tuesday", kind: "strength", minutes: 40 },
      { weekday: "saturday", kind: "long_run", minutes: 45 },
    ],
  };
}

const ACCEPT_DECISION_FIXTURE: ApiDailyDecision = {
  saved_kind: "easy_run",
  proposed_kind: "easy_run",
  adjusted_by_safety: false,
  against_recommendation: false,
  log: null,
  stored_plan_changed: false,
};

const DEMO_INICIO_PRESCRIPTION_FIXTURE: ApiDailyPrescription = {
  prescription_date: "2026-12-05",
  plan_variant: "planned_workout",
  source_mode: "precalculated",
  decision_status: "maintain_plan",
  discipline: "running",
  session_title: "Rodaje suave en Z2 para mantener la base",
  duration_min: 30,
  target_intensity: "Z2 suave",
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
    title: "Rodaje suave en Z2 para mantener la base",
    decision_status: "maintain_plan",
    safety_flags: [],
    parts: ["running"],
    duration_min: 30,
  },
  nutrition_snapshot: {
    kcal_today: 2400,
    protein_g: 145,
    carbs_g: 300,
    fat_g: 65,
    pre_workout_cho_g_range: [0, 40],
    planned_intra_cho_g_per_h_range: [0, 0],
    post_workout_cho_g_range: [0, 30],
    post_workout_pro_g: 25,
    reds_floor_triggered: false,
  },
  physiology_snapshot: {
    fitness_score: 80,
    hrv_status: "optimal",
    z_score_today: 0.1,
    rhr_delta_bpm: 0,
    sleep_hours_today: 7.4,
    acwr: 1.02,
    acwr_status: "optimal",
    monotony_7d: 1.1,
    last_session_rpe: 5,
    post_session_rating: 4,
    history_days: 14,
  },
  citations: [],
  coach_rationale: "Mantén rodaje suave en Z2 sin compensar volumen atrasado.",
  ai_disclaimer: "Generado por IA · Orientación deportiva, no consejo médico",
  llm_provider: "local_openai_compatible",
  llm_model: "fixture-coach",
  template_keys: ["optimal_quality_running"],
  from_fallback: false,
};

function goToSlide5(scope: HTMLElement) {
  const progress = within(scope).getByRole("progressbar");
  while (Number(progress.getAttribute("aria-valuenow")) < 6) {
    fireEvent.click(within(scope).getByRole("button", { name: "Siguiente" }));
  }
}

describe("MissedSessionSlide & CU-10 API integration (DB_05f & DB_05f_Descartada)", () => {
  it("maps demo-inicio (beginner 5K, no race date) and renders the moved variant from POST /api/v1/plans/replace-missed", async () => {
    const capturedRequests: ReplaceMissedRequest[] = [];
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.url.includes("/prescribe-demo")) {
        return jsonResponse(200, DEMO_INICIO_PRESCRIPTION_FIXTURE);
      }
      if (request.url.endsWith("/api/v1/plans/replace-missed")) {
        capturedRequests.push((await request.json()) as ReplaceMissedRequest);
        return jsonResponse(200, MOVED_FIXTURE);
      }
      return jsonResponse(200, ACCEPT_DECISION_FIXTURE);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const { container } = render(<ShowcaseShell initialScenarioId="missed_session" />);
    const phone = screen.getByTestId("phone-frame");

    // Verify demo-inicio metadata: beginner 5K, no race date
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");
    expect(within(rightGuide).getByText(/Objetivo 5K · Sin fecha/)).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Briefing de hoy" }));
    goToSlide5(phone);

    const root = await within(phone).findByTestId("missed-session-reallocated");
    expect(capturedRequests).toEqual([DEMO_INICIO_MISSED_SESSION_REQUEST]);
    expect(within(root).getByText("Ajuste semanal · Sesión pendiente")).toBeDefined();
    expect(within(root).getByRole("heading", { name: "Semana reorganizada" })).toBeDefined();
    expect(within(root).getByText("Recolocada · Jueves → Domingo")).toBeDefined();
    expect(within(root).getByText(/Rodaje suave Z2 · 30 min pasa al domingo/)).toBeDefined();
    expect(within(root).getByText("Solo en tu disponibilidad elegida (M, J, S, D)")).toBeDefined();
    expect(within(root).getByText(/El volumen perdido no se recupera/)).toBeDefined();
    expect(within(root).getByText("Tu rutina de gimnasio no cambia.")).toBeDefined();
    expect(within(root).getByText(/Más adelante podrás mover sesiones a mano/)).toBeDefined();
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    assertGuardrails(container);
  });

  it.each<DropReason>(["volume_cap", "hard_spacing", "safety_veto", "no_free_slot"])(
    "renders the Descartada variant with distinct Spanish copy for reason=%s",
    async (reason) => {
      vi.stubGlobal("fetch", async (request: Request) => {
        if (request.url.includes("/prescribe-demo")) {
          return jsonResponse(200, DEMO_INICIO_PRESCRIPTION_FIXTURE);
        }
        if (request.url.endsWith("/api/v1/plans/replace-missed")) {
          return jsonResponse(200, buildDroppedFixture(reason));
        }
        return jsonResponse(200, ACCEPT_DECISION_FIXTURE);
      });
      client.setConfig({ fetch: globalThis.fetch });

      const { container } = render(<ShowcaseShell initialScenarioId="missed_session" />);
      const phone = screen.getByTestId("phone-frame");
      fireEvent.click(within(phone).getByRole("button", { name: "Briefing de hoy" }));
      goToSlide5(phone);

      const root = await within(phone).findByTestId("missed-session-discarded");
      expect(within(root).getByText("Ajuste semanal · Sesión descartada")).toBeDefined();
      expect(
        within(root).getByRole("heading", { name: "Descartada, no se acumula" }),
      ).toBeDefined();
      expect(
        within(root).getByText("Sesión del jueves omitida · El plan sigue igual"),
      ).toBeDefined();
      expect(within(root).getByText("Rodaje suave Z2 · 30 min (Jueves)")).toBeDefined();
      expect(within(root).getByText(DROP_REASON_COPY[reason])).toBeDefined();
      expect(within(root).getByText("Sin apretar la semana")).toBeDefined();
      expect(within(root).getByText("Sin pagar volumen atrasado")).toBeDefined();
      expect(within(root).getByText("Tu rutina de gimnasio no cambia.")).toBeDefined();
      expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
      assertGuardrails(container);
    },
  );

  it("shows an honest Spanish error with Reintentar when replaceMissedRun fails and never fabricates an adjustment", async () => {
    let attempts = 0;
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.url.includes("/prescribe-demo")) {
        return jsonResponse(200, DEMO_INICIO_PRESCRIPTION_FIXTURE);
      }
      if (request.url.endsWith("/api/v1/plans/replace-missed")) {
        attempts += 1;
        if (attempts === 1) {
          return jsonResponse(503, { detail: "SERVICE_UNAVAILABLE" });
        }
        return jsonResponse(200, MOVED_FIXTURE);
      }
      return jsonResponse(200, ACCEPT_DECISION_FIXTURE);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const { container } = render(<ShowcaseShell initialScenarioId="missed_session" />);
    const phone = screen.getByTestId("phone-frame");
    fireEvent.click(within(phone).getByRole("button", { name: "Briefing de hoy" }));
    goToSlide5(phone);

    const alert = await within(phone).findByRole("alert");
    expect(within(phone).getByTestId("missed-session-error")).toBeDefined();
    expect(within(alert).getByText(MISSED_SESSION_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(
      within(alert).getByText(
        "No se ha mostrado ningún reajuste provisional sin respuesta del servidor.",
      ),
    ).toBeDefined();
    expect(within(phone).queryByTestId("missed-session-reallocated")).toBeNull();
    expect(within(phone).queryByTestId("missed-session-discarded")).toBeNull();
    expect(
      (within(phone).getByRole("button", { name: "Entendido" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    assertGuardrails(container);

    // Retry recovers cleanly once the API responds 200
    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => {
      expect(within(phone).getByTestId("missed-session-reallocated")).toBeDefined();
    });
    expect(attempts).toBe(2);
    expect(
      (within(phone).getByRole("button", { name: "Entendido" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("renders a directly supplied discarded fixture cleanly in isolation", () => {
    const base = createScenarioProfile("missed_session");
    const discardedProfile = {
      ...base,
      briefing: {
        ...base.briefing,
        missedSessionAdjustment: structuredClone(DISCARDED_MISSED_SESSION_DETAIL),
      },
    };

    const { container } = render(<MissedSessionSlide profile={discardedProfile} />);

    const root = screen.getByTestId("missed-session-discarded");
    expect(within(root).getByRole("heading", { name: "Descartada, no se acumula" })).toBeDefined();
    expect(within(root).getByText(DROP_REASON_COPY.no_free_slot)).toBeDefined();
    assertGuardrails(container);
  });

  it("keeps gym sessions untouched in week1Days when mapping a moved response", () => {
    const base = createScenarioProfile("missed_session");
    const mapped = mapApiReplaceMissedToAdjustment(MOVED_FIXTURE, {
      request: DEMO_INICIO_MISSED_SESSION_REQUEST,
      week1Days: base.week1Days,
      briefing: base.briefing,
    });

    const tuesdayGym = mapped.week1Days.find((day) => day.dayKey === "M");
    const thursdayMissed = mapped.week1Days.find((day) => day.dayKey === "J");
    const sundayMoved = mapped.week1Days.find((day) => day.dayKey === "D");

    expect(tuesdayGym?.sessionType).toBe("strength");
    expect(tuesdayGym?.title).toBe("Tren Superior A");
    expect(thursdayMissed?.status).toBe("missed");
    expect(sundayMoved?.status).toBe("reallocated");
    expect(sundayMoved?.reallocatedFrom).toBe("J");
    expect(sundayMoved?.title).toBe("Rodaje suave Z2 · 30 min");
  });

  it("renders Descartada inside BriefingFlow via injected PhoneDataSource", async () => {
    const droppedAdjustment = mapApiReplaceMissedToAdjustment(buildDroppedFixture("hard_spacing"), {
      request: DEMO_INICIO_MISSED_SESSION_REQUEST,
      week1Days: createScenarioProfile("missed_session").week1Days,
      briefing: createScenarioProfile("missed_session").briefing,
    });

    const { container } = render(
      <MockStoreProvider
        initialScenarioId="missed_session"
        dataSource={{
          getTodayIso: () => "2026-12-05",
          getScenarioProfile: createScenarioProfile,
          getTodayBriefing: (id) => createScenarioProfile(id).briefing,
          previewColdStartPlan: vi.fn(),
          replaceMissedSession: async () => droppedAdjustment,
          decideDaily: vi.fn(),
          advanceWeeklyPlan: vi.fn(),
          getPrescription: (input) => mockDataSource.getPrescription(input),
          getDashboard: mockDataSource.getDashboard,
          recalculateNutrition: vi.fn(),
        }}
      >
        <BriefingFlow />
      </MockStoreProvider>,
    );

    const flow = screen.getByTestId("briefing-flow");
    goToSlide5(flow);

    const root = await within(flow).findByTestId("missed-session-discarded");
    expect(within(root).getByText(DROP_REASON_COPY.hard_spacing)).toBeDefined();
    expect(within(flow).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    assertGuardrails(container);
  });
});
