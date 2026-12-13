import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type AdvanceReason,
  type PlanAdvance as ApiPlanAdvance,
  type PlanPreview as ApiPlanPreview,
  client,
  type PlanAdvanceRequest,
  type PlanPreviewRequest,
} from "../../api/client";
import {
  ADVANCE_REASON_META,
  createApiDataSource,
  type MissedSessionAdjustment,
  mapAdvanceReasonToChip,
  mockDataSource,
  type PhoneDataSource,
  PLAN_ADVANCE_NETWORK_ERROR_MESSAGE,
  PLAN_ADVANCE_VALIDATION_ERROR_MESSAGE,
  PLAN_PREVIEW_NETWORK_ERROR_MESSAGE,
  PLAN_PREVIEW_VALIDATION_ERROR_MESSAGE,
  PlanAdvanceApiError,
  type PlanPreview,
  PlanPreviewApiError,
  type WeeklyAdvanceResult,
} from "../data";
import {
  createInitialMockState,
  createMockStoreReducer,
  MockStoreProvider,
  useMockStore,
} from "../MockStoreContext";
import { createScenarioProfile, DEMO_SCENARIO_IDS } from "../scenarios";
import type { OnboardingPayload, ScenarioId } from "../types";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SAMPLE_ONBOARDING_PAYLOAD: OnboardingPayload = {
  focus: "hybrid",
  goal: "10k",
  raceDate: "2027-04-18",
  availableDays: ["L", "X", "V", "S"],
  longRunDay: "S",
  hasGymAccess: true,
  runnerLevel: "intermediate",
  weeklyVolume: "10_25",
};

const SAMPLE_API_PREVIEW: ApiPlanPreview = {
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

const SAMPLE_API_ADVANCE: ApiPlanAdvance = {
  next_week: {
    start: "2026-12-07",
    kind: "build",
    volume_factor: 1.05,
    keep_intensity: false,
    reasons: [],
  },
  outline: [
    { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
    { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
    { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
    { start: "2027-01-04", kind: "build", volume_factor: 1.05 },
  ],
  history_weeks_used: 8,
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("mockDataSource parity", () => {
  it.each(DEMO_SCENARIO_IDS)(
    "returns the exact same plan and briefing as before for %s",
    (scenarioId: ScenarioId) => {
      const expected = createScenarioProfile(scenarioId);

      const profile = mockDataSource.getScenarioProfile(scenarioId);
      const briefing = mockDataSource.getTodayBriefing(scenarioId);
      const initialState = createInitialMockState(scenarioId, mockDataSource);

      expect(profile).toEqual(expected);
      expect(briefing).toEqual(expected.briefing);
      expect(initialState.profile).toEqual(expected);
      expect(initialState.profile.week1Days).toEqual(expected.week1Days);
      expect(initialState.profile.fourWeekOutline).toEqual(expected.fourWeekOutline);
    },
  );

  it("returns fresh clones from getScenarioProfile so callers cannot mutate templates", () => {
    const first = mockDataSource.getScenarioProfile("hybrid_optimal");
    const second = mockDataSource.getScenarioProfile("hybrid_optimal");

    const firstDay = first.week1Days[0];
    const secondDay = second.week1Days[0];
    expect(firstDay).toBeDefined();
    expect(secondDay).toBeDefined();
    if (!firstDay || !secondDay) return;

    firstDay.title = "Modificado";
    expect(secondDay.title).not.toBe("Modificado");
  });

  it("produces a valid 7-day and 4-week preview asynchronously for Storybook/test payloads", async () => {
    const preview = await mockDataSource.previewColdStartPlan(SAMPLE_ONBOARDING_PAYLOAD);
    expect(preview.week1Days).toHaveLength(7);
    expect(preview.week1Days[0]?.status).toBe("today");
    expect(preview.fourWeekOutline).toHaveLength(4);
    expect(preview.fourWeekOutline[0]?.isDetailed).toBe(true);
    expect(preview.fourWeekOutline.slice(1).every((w) => !w.isDetailed)).toBe(true);
  });

  it("returns missed-session adjustment only for missed_session and null for other scenarios", () => {
    const missedProfile = createScenarioProfile("missed_session");
    const adjustment = mockDataSource.getMissedSessionAdjustment({
      scenarioId: "missed_session",
      week1Days: missedProfile.week1Days,
      briefing: missedProfile.briefing,
      availableDays: missedProfile.availableDays,
    });

    expect(adjustment).not.toBeNull();
    expect(adjustment?.week1Days).toEqual(missedProfile.week1Days);
    expect(adjustment?.briefing).toEqual(missedProfile.briefing);
    expect(adjustment?.detail.outcome).toBe("reallocated");
    expect(adjustment?.week1Days.find((day) => day.dayKey === "J")?.status).toBe("missed");
    expect(adjustment?.week1Days.find((day) => day.dayKey === "V")?.reallocatedFrom).toBe("J");

    const discardedAdjustment = mockDataSource.getMissedSessionAdjustment({
      scenarioId: "missed_session",
      week1Days: missedProfile.week1Days.map((day) =>
        day.status === "reallocated"
          ? { ...day, status: "today", reallocatedFrom: undefined }
          : day,
      ),
      briefing: { ...missedProfile.briefing, missedSessionAdjustment: undefined },
      availableDays: missedProfile.availableDays,
    });
    expect(discardedAdjustment?.detail.outcome).toBe("discarded");

    for (const scenarioId of [
      "hybrid_optimal",
      "fatigue_veto",
      "moderate_change",
      "onboarding",
    ] as const) {
      const profile = createScenarioProfile(scenarioId);
      expect(
        mockDataSource.getMissedSessionAdjustment({
          scenarioId,
          week1Days: profile.week1Days,
          briefing: profile.briefing,
          availableDays: profile.availableDays,
        }),
      ).toBeNull();
    }
  });
});

describe("apiDataSource (POST /api/v1/plans/preview)", () => {
  it("posts closed onboarding answers with browser today and maps response codes to Spanish view types", async () => {
    let capturedUrl = "";
    let capturedBody: PlanPreviewRequest | null = null;

    vi.stubGlobal("fetch", async (request: Request) => {
      capturedUrl = request.url;
      capturedBody = (await request.json()) as PlanPreviewRequest;
      return jsonResponse(200, SAMPLE_API_PREVIEW);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const source = createApiDataSource({ getTodayIso: () => "2026-12-13" });
    const preview = await source.previewColdStartPlan(SAMPLE_ONBOARDING_PAYLOAD);

    expect(capturedUrl).toMatch(/\/api\/v1\/plans\/preview$/);
    expect(capturedBody).toEqual({
      today: "2026-12-13",
      focus: "hybrid",
      goal: "10k",
      race_date: "2027-04-18",
      available_days: ["monday", "wednesday", "friday", "saturday"],
      long_run_day: "saturday",
      gym: true,
      runner_level: "intermediate",
      weekly_volume: "10_25",
      safety_flags: [],
    });

    expect(preview.week1Days).toHaveLength(7);
    expect(preview.week1Days[0]).toMatchObject({
      dayKey: "D",
      dayNumber: 13,
      status: "today",
      title: "Rodaje suave Z2 · 30 min",
    });
    expect(preview.week1Days[1]).toMatchObject({
      dayKey: "L",
      sessionType: "strength",
      title: "Cuerpo completo A · 45 min",
    });
    expect(preview.week1Days[6]).toMatchObject({
      dayKey: "S",
      sessionType: "run",
      title: "Tirada larga Z2 · 50 min",
    });

    expect(preview.fourWeekOutline).toHaveLength(4);
    expect(preview.fourWeekOutline[0]?.isDetailed).toBe(true);
    expect(preview.fourWeekOutline[1]?.isDetailed).toBe(false);
    expect(preview.fourWeekOutline[2]?.phase).toBe("load_plus");
    expect(preview.fourWeekOutline[3]?.phase).toBe("deload");
    expect(preview.planBlocks?.currentBlock).toBe(1);
    expect(preview.planBlocks?.totalBlocks).toBe(5);
    expect(preview.savedRoutines?.map((r) => r.name)).toEqual([
      "Cuerpo completo A",
      "Cuerpo completo B",
    ]);
  });

  it("maps health focus to general_fitness with null race_date and null long_run_day", async () => {
    let capturedBody: PlanPreviewRequest | null = null;
    vi.stubGlobal("fetch", async (request: Request) => {
      capturedBody = (await request.json()) as PlanPreviewRequest;
      return jsonResponse(200, {
        ...SAMPLE_API_PREVIEW,
        goal: "general_fitness",
        race_date: null,
        block_count: 1,
        gym_routines: [],
      } satisfies ApiPlanPreview);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const source = createApiDataSource({ getTodayIso: () => "2026-12-13" });
    const preview = await source.previewColdStartPlan({
      focus: "health",
      goal: "fitness",
      raceDate: "2027-04-18",
      availableDays: ["L", "X", "V"],
      longRunDay: "V",
      hasGymAccess: false,
      runnerLevel: "beginner",
      weeklyVolume: "0_10",
    });

    expect(capturedBody).toEqual({
      today: "2026-12-13",
      focus: "health",
      goal: "general_fitness",
      race_date: null,
      available_days: ["monday", "wednesday", "friday"],
      long_run_day: null,
      gym: false,
      runner_level: "beginner",
      weekly_volume: "0_10",
      safety_flags: [],
    });
    expect(preview.savedRoutines).toEqual([]);
    expect(preview.planBlocks?.totalBlocks).toBe(1);
    expect(preview.planBlocks?.taper).toBeNull();
  });

  it("throws an honest Spanish PlanPreviewApiError on network failure, 503, and 422", async () => {
    const source = createApiDataSource({ getTodayIso: () => "2026-12-13" });

    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.previewColdStartPlan(SAMPLE_ONBOARDING_PAYLOAD)).rejects.toMatchObject({
      name: "PlanPreviewApiError",
      message: PLAN_PREVIEW_NETWORK_ERROR_MESSAGE,
      status: null,
    });

    vi.stubGlobal("fetch", async () => jsonResponse(503, { detail: "UNAVAILABLE" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.previewColdStartPlan(SAMPLE_ONBOARDING_PAYLOAD)).rejects.toBeInstanceOf(
      PlanPreviewApiError,
    );

    vi.stubGlobal("fetch", async () => jsonResponse(422, { detail: "RACE_DATE_NOT_FUTURE" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.previewColdStartPlan(SAMPLE_ONBOARDING_PAYLOAD)).rejects.toMatchObject({
      message: PLAN_PREVIEW_VALIDATION_ERROR_MESSAGE,
      status: 422,
    });
  });
});

describe("apiDataSource (POST /api/v1/plans/advance)", () => {
  it("posts closed weekly advance payload and maps detailed next week and slid outline", async () => {
    let capturedUrl = "";
    let capturedBody: PlanAdvanceRequest | null = null;

    vi.stubGlobal("fetch", async (request: Request) => {
      capturedUrl = request.url;
      capturedBody = (await request.json()) as PlanAdvanceRequest;
      return jsonResponse(200, SAMPLE_API_ADVANCE);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const source = createApiDataSource();
    const profile = createScenarioProfile("hybrid_optimal");
    const result = await source.advanceWeeklyPlan({ profile });

    expect(capturedUrl).toMatch(/\/api\/v1\/plans\/advance$/);
    expect(capturedBody).toEqual({
      goal: "10k",
      race_date: "2027-04-18",
      runner_level: "experienced",
      acwr_status: "optimal",
      finished: {
        kind: "build",
        volume_factor: 1.0,
        sessions_planned: 5,
        sessions_done: 3,
        consecutive_build_weeks: 1,
      },
      outline: [
        { start: "2026-12-07", kind: "build", volume_factor: 1.05 },
        { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
        { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
        { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
      ],
      weekly_load_au: [285, 300, 315, 225, 310, 325, 340, 355],
    });

    expect(result.week1Days).toHaveLength(7);
    expect(result.week1Days[0]).toMatchObject({
      dayKey: "L",
      dayNumber: 7,
      dateLabel: "Lun 7 dic",
      status: "today",
    });
    expect(result.fourWeekOutline).toHaveLength(4);
    expect(result.fourWeekOutline[0]).toMatchObject({
      weekNumber: 1,
      dateRange: "7 – 13 dic",
      isDetailed: true,
    });
    expect(result.fourWeekOutline[1]).toMatchObject({
      weekNumber: 2,
      dateRange: "14 – 20 dic",
      isDetailed: false,
    });
    expect(result.weeklyAdvanceContext.currentWeekStartIso).toBe("2026-12-07");
    expect(result.weeklyAdvanceContext.consecutiveBuildWeeks).toBe(2);
    expect(result.weeklyAdvanceContext.upcomingOutline).toEqual(SAMPLE_API_ADVANCE.outline);
    expect(result.summary).toMatchObject({
      volumeFactor: 1.05,
      keepIntensity: false,
      historyWeeksUsed: 8,
      finishedSessionsDone: 3,
      finishedSessionsPlanned: 5,
      canAdvanceAgain: true,
    });
  });

  it("maps every AdvanceReason code to neutral Spanish copy without mesociclo or emojis", () => {
    const allReasons: AdvanceReason[] = [
      "deload_after_load_weeks",
      "taper_keeps_intensity",
      "acwr_caution",
      "acwr_spike",
      "level_cap",
      "growth_cap",
      "unfulfilled_week",
      "short_history",
    ];
    expect(Object.keys(ADVANCE_REASON_META).sort()).toEqual([...allReasons].sort());
    for (const reason of allReasons) {
      const chip = mapAdvanceReasonToChip(reason);
      expect(chip.code).toBe(reason);
      expect(chip.label.trim().length).toBeGreaterThan(5);
      expect(chip.label.toLowerCase()).not.toContain("mesociclo");
      expect(/\p{Extended_Pictographic}/u.test(chip.label)).toBe(false);
    }
  });

  it("throws an honest Spanish PlanAdvanceApiError on network failure, 503, and 422", async () => {
    const source = createApiDataSource();
    const profile = createScenarioProfile("hybrid_optimal");

    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.advanceWeeklyPlan({ profile })).rejects.toMatchObject({
      name: "PlanAdvanceApiError",
      message: PLAN_ADVANCE_NETWORK_ERROR_MESSAGE,
      status: null,
    });

    vi.stubGlobal("fetch", async () => jsonResponse(503, { detail: "UNAVAILABLE" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.advanceWeeklyPlan({ profile })).rejects.toBeInstanceOf(PlanAdvanceApiError);

    vi.stubGlobal("fetch", async () => jsonResponse(422, { detail: "INVALID_PLAN_ADVANCE" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.advanceWeeklyPlan({ profile })).rejects.toMatchObject({
      message: PLAN_ADVANCE_VALIDATION_ERROR_MESSAGE,
      status: 422,
    });
  });
});

function SeamProbe() {
  const { state, switchScenario, resetScenario, completeOnboarding } = useMockStore();
  return (
    <div>
      <p data-testid="probe-headline">{state.profile.briefing.headline}</p>
      <p data-testid="probe-week1-focus">{state.profile.fourWeekOutline[0]?.focusLabel ?? ""}</p>
      <p data-testid="probe-today-title">
        {state.profile.week1Days.find((d) => d.status === "today" || d.status === "reallocated")
          ?.title ?? ""}
      </p>
      <p data-testid="probe-onboarding-error">{state.onboardingError ?? ""}</p>
      <button type="button" onClick={() => switchScenario("missed_session")}>
        Cambiar a perdida
      </button>
      <button type="button" onClick={() => resetScenario()}>
        Reiniciar
      </button>
      <button
        type="button"
        onClick={() => {
          void completeOnboarding(SAMPLE_ONBOARDING_PAYLOAD);
        }}
      >
        Completar alta
      </button>
    </div>
  );
}

describe("MockStoreProvider with injected fake PhoneDataSource", () => {
  it("reads initial briefing, missed-session adjustment, switch/reset, and async onboarding preview from the injected source", async () => {
    const baseProfile = createScenarioProfile("hybrid_optimal");
    const fakeBriefing = {
      ...baseProfile.briefing,
      headline: "Briefing servido desde fuente inyectada",
    };

    const fakeMissedDetail: MissedSessionAdjustment["detail"] = {
      outcome: "reallocated",
      missedDayKey: "J",
      missedDayLabel: "Jueves",
      missedSessionTitle: "Reajuste desde API falsa · 32 min",
      targetDayKey: "V",
      targetDayLabel: "Viernes",
      reallocatedTitle: "Reajuste desde API falsa · 32 min",
      reallocatedSummary: "Reajuste desde API falsa · 32 min pasa a hoy",
      gymUntouchedNote: "Tu rutina de gimnasio no cambia.",
      manualMoveLaterNote:
        "El reajuste ya está aplicado en tu semana. Más adelante podrás mover sesiones a mano en Plan sin avisos.",
    };

    const fakeMissedAdjustment: MissedSessionAdjustment = {
      week1Days: createScenarioProfile("missed_session").week1Days.map((day) =>
        day.status === "reallocated" ? { ...day, title: "Reajuste desde API falsa · 32 min" } : day,
      ),
      briefing: {
        ...createScenarioProfile("missed_session").briefing,
        headline: "Reajuste semanal desde fuente falsa",
        missedSessionAdjustment: fakeMissedDetail,
      },
      detail: fakeMissedDetail,
    };

    const fakeColdStartPreview: PlanPreview = {
      week1Days: baseProfile.week1Days.map((day) =>
        day.status === "today" ? { ...day, title: "Sesión Día 1 desde preview falso" } : day,
      ),
      fourWeekOutline: [
        {
          weekNumber: 1,
          dateRange: "30 nov – 6 dic",
          focusLabel: "Bloque preview inyectado",
          summary: "Generado por fuente de prueba",
          isDetailed: true,
        },
        ...baseProfile.fourWeekOutline.slice(1),
      ],
      briefing: {
        ...baseProfile.briefing,
        kind: "cold_start",
        headline: "Plan inicial desde fuente falsa",
      },
    };

    const getScenarioProfile = vi.fn((scenarioId: ScenarioId) => createScenarioProfile(scenarioId));
    const getTodayBriefing = vi.fn((scenarioId: ScenarioId) =>
      scenarioId === "hybrid_optimal" ? fakeBriefing : createScenarioProfile(scenarioId).briefing,
    );
    const getMissedSessionAdjustment = vi.fn(({ scenarioId }: { scenarioId: ScenarioId }) =>
      scenarioId === "missed_session" ? fakeMissedAdjustment : null,
    );
    const previewColdStartPlan = vi.fn(async (_payload: OnboardingPayload) => fakeColdStartPreview);
    const advanceWeeklyPlan = vi.fn(
      async ({
        profile,
      }: {
        profile: ReturnType<typeof createScenarioProfile>;
      }): Promise<WeeklyAdvanceResult> => mockDataSource.advanceWeeklyPlan({ profile }),
    );

    const fakeSource: PhoneDataSource = {
      getScenarioProfile,
      getTodayBriefing,
      getMissedSessionAdjustment,
      previewColdStartPlan,
      advanceWeeklyPlan,
    };

    render(
      <MockStoreProvider initialScenarioId="hybrid_optimal" dataSource={fakeSource}>
        <SeamProbe />
      </MockStoreProvider>,
    );

    expect(getScenarioProfile).toHaveBeenCalledWith("hybrid_optimal");
    expect(getTodayBriefing).toHaveBeenCalledWith("hybrid_optimal");
    expect(getMissedSessionAdjustment).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("probe-headline").textContent).toBe(
      "Briefing servido desde fuente inyectada",
    );

    fireEvent.click(screen.getByRole("button", { name: "Cambiar a perdida" }));
    expect(getMissedSessionAdjustment).toHaveBeenLastCalledWith(
      expect.objectContaining({ scenarioId: "missed_session" }),
    );
    expect(screen.getByTestId("probe-headline").textContent).toBe(
      "Reajuste semanal desde fuente falsa",
    );
    expect(screen.getByTestId("probe-today-title").textContent).toBe(
      "Reajuste desde API falsa · 32 min",
    );

    fireEvent.click(screen.getByRole("button", { name: "Completar alta" }));
    expect(previewColdStartPlan).toHaveBeenCalledWith(SAMPLE_ONBOARDING_PAYLOAD);
    await waitFor(() => {
      expect(screen.getByTestId("probe-headline").textContent).toBe(
        "Plan inicial desde fuente falsa",
      );
    });
    expect(screen.getByTestId("probe-week1-focus").textContent).toBe("Bloque preview inyectado");
    expect(screen.getByTestId("probe-today-title").textContent).toBe(
      "Sesión Día 1 desde preview falso",
    );

    const callsBeforeReset = getScenarioProfile.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Reiniciar" }));
    expect(getScenarioProfile.mock.calls.length).toBeGreaterThan(callsBeforeReset);
    expect(screen.getByTestId("probe-headline").textContent).toBe(
      "Reajuste semanal desde fuente falsa",
    );
  });

  it("applies preview cleanly in createMockStoreReducer without mutating state on error", async () => {
    const preview = await mockDataSource.previewColdStartPlan(SAMPLE_ONBOARDING_PAYLOAD);
    const reducer = createMockStoreReducer(mockDataSource);
    const state = createInitialMockState("onboarding", mockDataSource);

    const failed = reducer(state, {
      type: "FAIL_ONBOARDING_PREVIEW",
      errorMessage: "Servicio no disponible",
    });
    expect(failed.profile.onboardingCompleted).toBe(false);
    expect(failed.onboardingStatus).toBe("error");
    expect(failed.onboardingError).toBe("Servicio no disponible");

    const applied = reducer(failed, {
      type: "APPLY_ONBOARDING_PREVIEW",
      payload: SAMPLE_ONBOARDING_PAYLOAD,
      preview,
    });
    expect(applied.profile.onboardingCompleted).toBe(true);
    expect(applied.onboardingStatus).toBe("idle");
    expect(applied.onboardingError).toBeNull();
  });
});
