import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type AdvanceReason,
  type DailyDecision as ApiDailyDecision,
  type DailyPrescription as ApiDailyPrescription,
  type NutritionRecalculation as ApiNutritionRecalculation,
  type PlanAdvance as ApiPlanAdvance,
  type PlanPreview as ApiPlanPreview,
  client,
  type DailyDecisionRequest,
  type DropReason,
  type PlanAdvanceRequest,
  type PlanPreviewRequest,
  type RecalculateRequest,
  type ReplaceMissed,
  type ReplaceMissedRequest,
} from "../../api/client";
import {
  ADVANCE_REASON_META,
  buildReferenceLink,
  collectUniqueReferences,
  createApiDataSource,
  DAILY_DECISION_NETWORK_ERROR_MESSAGE,
  DAILY_DECISION_VALIDATION_ERROR_MESSAGE,
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  DASHBOARD_NOT_FOUND_ERROR_MESSAGE,
  DailyDecisionApiError,
  DashboardApiError,
  DEMO_DASHBOARD_FIXTURES,
  DROP_REASON_COPY,
  MISSED_SESSION_NETWORK_ERROR_MESSAGE,
  MISSED_SESSION_VALIDATION_ERROR_MESSAGE,
  type MissedSessionAdjustment,
  MissedSessionApiError,
  mapAdvanceReasonToChip,
  mapApiPrescriptionToView,
  mockDataSource,
  NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE,
  NUTRITION_RECALCULATE_VALIDATION_ERROR_MESSAGE,
  NutritionRecalculateApiError,
  type PhoneDataSource,
  PLAN_ADVANCE_NETWORK_ERROR_MESSAGE,
  PLAN_ADVANCE_VALIDATION_ERROR_MESSAGE,
  PLAN_PREVIEW_NETWORK_ERROR_MESSAGE,
  PLAN_PREVIEW_VALIDATION_ERROR_MESSAGE,
  PlanAdvanceApiError,
  type PlanPreview,
  PlanPreviewApiError,
  PRESCRIPTION_NETWORK_ERROR_MESSAGE,
  PRESCRIPTION_NOT_FOUND_ERROR_MESSAGE,
  PrescriptionApiError,
  type RecalculatedNutritionResult,
  resolveDemoUserId,
  SCENARIO_DEMO_USER_ID,
  type WeeklyAdvanceResult,
} from "../data";
import {
  createInitialMockState,
  createMockStoreReducer,
  MockStoreProvider,
  useMockStore,
} from "../MockStoreContext";
import {
  createScenarioProfile,
  DEMO_INICIO_MISSED_SESSION_REQUEST,
  DEMO_SCENARIO_IDS,
} from "../scenarios";
import type { DailyDecisionOutcome, OnboardingPayload, ScenarioId } from "../types";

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

  it("computes deterministic missed-session adjustments asynchronously for moved and dropped cases", async () => {
    const missedProfile = createScenarioProfile("missed_session");
    const moved = await mockDataSource.replaceMissedSession({
      request: DEMO_INICIO_MISSED_SESSION_REQUEST,
      week1Days: missedProfile.week1Days,
      briefing: missedProfile.briefing,
    });

    expect(moved.detail.outcome).toBe("reallocated");
    expect(moved.week1Days.find((day) => day.dayKey === "J")?.status).toBe("missed");
    expect(moved.week1Days.find((day) => day.dayKey === "D")?.reallocatedFrom).toBe("J");
    expect(moved.week1Days.find((day) => day.dayKey === "M")?.sessionType).toBe("strength");

    const droppedCap = await mockDataSource.replaceMissedSession({
      request: { ...DEMO_INICIO_MISSED_SESSION_REQUEST, volume_cap_minutes: 60 },
      week1Days: missedProfile.week1Days,
      briefing: missedProfile.briefing,
    });
    expect(droppedCap.detail.outcome).toBe("discarded");
    if (droppedCap.detail.outcome === "discarded") {
      expect(droppedCap.detail.dropReason).toBe("volume_cap");
      expect(droppedCap.detail.noCompensationReason).toBe(DROP_REASON_COPY.volume_cap);
    }
  });

  it("computes deterministic daily decisions asynchronously in mockDataSource", async () => {
    const accepted = await mockDataSource.decideDaily({
      savedKind: "interval_run",
      safetyFlags: ["MODULATE_TO_Z2"],
      decision: "accept",
    });
    expect(accepted).toEqual({
      savedKind: "interval_run",
      proposedKind: "easy_run",
      adjustedBySafety: true,
      againstRecommendation: false,
      log: null,
      storedPlanChanged: false,
    });

    const against = await mockDataSource.decideDaily({
      savedKind: "interval_run",
      safetyFlags: ["MODULATE_TO_Z2"],
      decision: "decline",
      alternative: { activityId: "gym_light_35", durationMin: 35, effort: "exigente" },
    });
    expect(against.againstRecommendation).toBe(true);
    expect(against.storedPlanChanged).toBe(false);
    expect(against.log).toEqual({
      alternative: "full_gym",
      durationMin: 35,
      effort: "demanding",
      againstRecommendation: true,
    });
  });
});

describe("apiDataSource (CU-10 replace-missed & CU-09 daily/decision)", () => {
  it("posts ReplaceMissedRequest and maps moved and each dropped reason to Spanish copy", async () => {
    const missedProfile = createScenarioProfile("missed_session");
    let capturedUrl = "";
    let capturedBody: ReplaceMissedRequest | null = null;

    vi.stubGlobal("fetch", async (request: Request) => {
      capturedUrl = request.url;
      capturedBody = (await request.json()) as ReplaceMissedRequest;
      return jsonResponse(200, {
        action: "moved",
        missed: { weekday: "thursday", kind: "easy_run", minutes: 30 },
        new_day: "sunday",
        reason: null,
        sessions: [
          { weekday: "tuesday", kind: "strength", minutes: 40 },
          { weekday: "saturday", kind: "long_run", minutes: 45 },
          { weekday: "sunday", kind: "easy_run", minutes: 30 },
        ],
      } satisfies ReplaceMissed);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const source = createApiDataSource();
    const moved = await source.replaceMissedSession({
      request: DEMO_INICIO_MISSED_SESSION_REQUEST,
      week1Days: missedProfile.week1Days,
      briefing: missedProfile.briefing,
    });

    expect(capturedUrl).toMatch(/\/api\/v1\/plans\/replace-missed$/);
    expect(capturedBody).toEqual(DEMO_INICIO_MISSED_SESSION_REQUEST);
    expect(moved.detail.outcome).toBe("reallocated");

    for (const reason of [
      "volume_cap",
      "hard_spacing",
      "safety_veto",
      "no_free_slot",
    ] as const satisfies readonly DropReason[]) {
      vi.stubGlobal("fetch", async () =>
        jsonResponse(200, {
          action: "dropped",
          missed: { weekday: "thursday", kind: "easy_run", minutes: 30 },
          new_day: null,
          reason,
          sessions: [
            { weekday: "tuesday", kind: "strength", minutes: 40 },
            { weekday: "saturday", kind: "long_run", minutes: 45 },
          ],
        } satisfies ReplaceMissed),
      );
      client.setConfig({ fetch: globalThis.fetch });

      const dropped = await source.replaceMissedSession({
        request: DEMO_INICIO_MISSED_SESSION_REQUEST,
        week1Days: missedProfile.week1Days,
        briefing: missedProfile.briefing,
      });
      expect(dropped.detail.outcome).toBe("discarded");
      if (dropped.detail.outcome === "discarded") {
        expect(dropped.detail.dropReason).toBe(reason);
        expect(dropped.detail.noCompensationReason).toBe(DROP_REASON_COPY[reason]);
      }
    }
  });

  it("throws an honest Spanish MissedSessionApiError on network failure, 503, and 422", async () => {
    const missedProfile = createScenarioProfile("missed_session");
    const source = createApiDataSource();
    const input = {
      request: DEMO_INICIO_MISSED_SESSION_REQUEST,
      week1Days: missedProfile.week1Days,
      briefing: missedProfile.briefing,
    };

    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.replaceMissedSession(input)).rejects.toMatchObject({
      name: "MissedSessionApiError",
      message: MISSED_SESSION_NETWORK_ERROR_MESSAGE,
      status: null,
    });

    vi.stubGlobal("fetch", async () => jsonResponse(503, { detail: "UNAVAILABLE" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.replaceMissedSession(input)).rejects.toBeInstanceOf(MissedSessionApiError);

    vi.stubGlobal("fetch", async () => jsonResponse(422, { detail: "INVALID_MISSED_SESSION" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.replaceMissedSession(input)).rejects.toMatchObject({
      message: MISSED_SESSION_VALIDATION_ERROR_MESSAGE,
      status: 422,
    });
  });

  it("posts DailyDecisionRequest and maps accept, decline + alternative, and errors", async () => {
    let capturedUrl = "";
    let capturedBody: DailyDecisionRequest | null = null;
    vi.stubGlobal("fetch", async (request: Request) => {
      capturedUrl = request.url;
      capturedBody = (await request.json()) as DailyDecisionRequest;
      return jsonResponse(200, {
        saved_kind: "interval_run",
        proposed_kind: "easy_run",
        adjusted_by_safety: true,
        against_recommendation: true,
        log: {
          alternative: "full_gym",
          duration_min: 35,
          effort: "demanding",
          against_recommendation: true,
        },
        stored_plan_changed: false,
      } satisfies ApiDailyDecision);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const source = createApiDataSource();
    const outcome = await source.decideDaily({
      savedKind: "interval_run",
      safetyFlags: ["MODULATE_TO_Z2"],
      decision: "decline",
      alternative: { activityId: "gym_light_35", durationMin: 35, effort: "exigente" },
    });

    expect(capturedUrl).toMatch(/\/api\/v1\/daily\/decision$/);
    expect(capturedBody).toEqual({
      saved_kind: "interval_run",
      safety_flags: ["MODULATE_TO_Z2"],
      decision: "decline",
      alternative: "full_gym",
      duration_min: 35,
      effort: "demanding",
    });
    expect(outcome).toEqual({
      savedKind: "interval_run",
      proposedKind: "easy_run",
      adjustedBySafety: true,
      againstRecommendation: true,
      log: {
        alternative: "full_gym",
        durationMin: 35,
        effort: "demanding",
        againstRecommendation: true,
      },
      storedPlanChanged: false,
    });

    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    client.setConfig({ fetch: globalThis.fetch });
    await expect(
      source.decideDaily({
        savedKind: "interval_run",
        safetyFlags: ["MODULATE_TO_Z2"],
        decision: "accept",
      }),
    ).rejects.toMatchObject({
      name: "DailyDecisionApiError",
      message: DAILY_DECISION_NETWORK_ERROR_MESSAGE,
      status: null,
    });

    vi.stubGlobal("fetch", async () => jsonResponse(422, { detail: "INVALID_DAILY_DECISION" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(
      source.decideDaily({
        savedKind: "interval_run",
        safetyFlags: ["MODULATE_TO_Z2"],
        decision: "accept",
      }),
    ).rejects.toBeInstanceOf(DailyDecisionApiError);
    await expect(
      source.decideDaily({
        savedKind: "interval_run",
        safetyFlags: ["MODULATE_TO_Z2"],
        decision: "accept",
      }),
    ).rejects.toMatchObject({
      message: DAILY_DECISION_VALIDATION_ERROR_MESSAGE,
      status: 422,
    });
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
        sessions_done: 4,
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
      finishedSessionsDone: 4,
      finishedSessionsPlanned: 5,
      canAdvanceAgain: true,
    });
  });

  it("feeds the real dashboard weekly history load into the advance request", async () => {
    const capturedBodies: PlanAdvanceRequest[] = [];
    vi.stubGlobal("fetch", async (request: Request) => {
      capturedBodies.push((await request.json()) as PlanAdvanceRequest);
      return jsonResponse(200, SAMPLE_API_ADVANCE);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const weeklyHistory = [
      {
        weekStartIso: "2026-11-23",
        rangeLabel: "23 nov – 29 nov",
        sessionsPlanned: 4,
        sessionsDone: 3,
        sessionsMissed: 1,
        loadAu: 410,
      },
      {
        weekStartIso: "2026-11-30",
        rangeLabel: "30 nov – 6 dic",
        sessionsPlanned: 4,
        sessionsDone: 4,
        sessionsMissed: 0,
        loadAu: 455,
      },
    ];
    await createApiDataSource().advanceWeeklyPlan({
      profile: createScenarioProfile("hybrid_optimal"),
      weeklyHistory,
    });

    expect(capturedBodies[0]?.weekly_load_au).toEqual([410, 455]);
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

describe("apiDataSource (GET /api/v1/users/{id}/dashboard)", () => {
  it("fetches GET /api/v1/users/{id}/dashboard for each demo scenario and maps API + illustrative fields", async () => {
    const capturedUrls: string[] = [];
    vi.stubGlobal("fetch", async (request: Request) => {
      capturedUrls.push(request.url);
      if (request.url.endsWith("/demo-optimo/dashboard")) {
        return jsonResponse(200, DEMO_DASHBOARD_FIXTURES.hybrid_optimal);
      }
      if (request.url.endsWith("/demo-fatiga/dashboard")) {
        return jsonResponse(200, DEMO_DASHBOARD_FIXTURES.fatigue_veto);
      }
      if (request.url.endsWith("/demo-doble/dashboard")) {
        return jsonResponse(200, DEMO_DASHBOARD_FIXTURES.moderate_change);
      }
      if (request.url.endsWith("/demo-inicio/dashboard")) {
        return jsonResponse(200, DEMO_DASHBOARD_FIXTURES.missed_session);
      }
      return jsonResponse(404, { detail: "NOT_FOUND" });
    });
    client.setConfig({ fetch: globalThis.fetch });

    const source = createApiDataSource();
    const optimo = await source.getDashboard("hybrid_optimal");
    const fatiga = await source.getDashboard("fatigue_veto");
    const doble = await source.getDashboard("moderate_change");
    const inicio = await source.getDashboard("missed_session");

    expect(capturedUrls).toEqual([
      expect.stringMatching(/\/api\/v1\/users\/demo-optimo\/dashboard$/),
      expect.stringMatching(/\/api\/v1\/users\/demo-fatiga\/dashboard$/),
      expect.stringMatching(/\/api\/v1\/users\/demo-doble\/dashboard$/),
      expect.stringMatching(/\/api\/v1\/users\/demo-inicio\/dashboard$/),
    ]);
    expect(optimo.fitness.total).toEqual({ value: 88, source: "api" });
    expect(fatiga.hrv.todayMs).toEqual({ value: 32, source: "api" });
    expect(doble.nutrition.plannedKcal).toEqual({ value: 2847, source: "api" });
    expect(inicio.sleep.durationLabel).toEqual({ value: "7 h 20 m", source: "api" });
  });

  it("throws an honest Spanish DashboardApiError on network failure, 503, and 404", async () => {
    const source = createApiDataSource();

    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.getDashboard("hybrid_optimal")).rejects.toMatchObject({
      name: "DashboardApiError",
      message: DASHBOARD_NETWORK_ERROR_MESSAGE,
      status: null,
    });

    vi.stubGlobal("fetch", async () => jsonResponse(503, { detail: "UNAVAILABLE" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.getDashboard("hybrid_optimal")).rejects.toBeInstanceOf(DashboardApiError);

    vi.stubGlobal("fetch", async () => jsonResponse(404, { detail: "NOT_FOUND" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.getDashboard("hybrid_optimal")).rejects.toMatchObject({
      message: DASHBOARD_NOT_FOUND_ERROR_MESSAGE,
      status: 404,
    });
  });
});

function SeamProbe() {
  const {
    state,
    switchScenario,
    resetScenario,
    completeOnboarding,
    loadMissedSessionAdjustment,
    decideBriefing,
  } = useMockStore();
  return (
    <div>
      <p data-testid="probe-headline">{state.profile.briefing.headline}</p>
      <p data-testid="probe-week1-focus">{state.profile.fourWeekOutline[0]?.focusLabel ?? ""}</p>
      <p data-testid="probe-today-title">
        {state.profile.week1Days.find((d) => d.status === "reallocated")?.title ??
          state.profile.week1Days.find((d) => d.status === "today")?.title ??
          ""}
      </p>
      <p data-testid="probe-decision">{state.profile.briefing.decision}</p>
      <p data-testid="probe-onboarding-error">{state.onboardingError ?? ""}</p>
      <button type="button" onClick={() => switchScenario("missed_session")}>
        Cambiar a perdida
      </button>
      <button
        type="button"
        onClick={() => {
          void loadMissedSessionAdjustment();
        }}
      >
        Cargar reajuste
      </button>
      <button
        type="button"
        onClick={() => {
          void decideBriefing("accepted_change");
        }}
      >
        Aceptar hoy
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
  it("reads initial briefing, async missed-session adjustment, async daily decision, switch/reset, and onboarding preview from the injected source", async () => {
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
      targetDayKey: "D",
      targetDayLabel: "Domingo",
      reallocatedTitle: "Reajuste desde API falsa · 32 min",
      reallocatedSummary: "Reajuste desde API falsa · 32 min pasa al domingo",
      gymUntouchedNote: "Tu rutina de gimnasio no cambia.",
      manualMoveLaterNote:
        "El reajuste ya está aplicado en tu semana. Más adelante podrás mover sesiones a mano en Plan sin avisos.",
    };

    const fakeMissedAdjustment: MissedSessionAdjustment = {
      week1Days: createScenarioProfile("missed_session").week1Days.map((day) =>
        day.dayKey === "D"
          ? {
              ...day,
              status: "reallocated",
              reallocatedFrom: "J",
              title: "Reajuste desde API falsa · 32 min",
            }
          : day,
      ),
      briefing: {
        ...createScenarioProfile("missed_session").briefing,
        headline: "Reajuste semanal desde fuente falsa",
        missedSessionAdjustment: fakeMissedDetail,
      },
      detail: fakeMissedDetail,
    };

    const fakeDecisionOutcome: DailyDecisionOutcome = {
      savedKind: "easy_run",
      proposedKind: "easy_run",
      adjustedBySafety: false,
      againstRecommendation: false,
      log: null,
      storedPlanChanged: false,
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
    const replaceMissedSession = vi.fn(async () => fakeMissedAdjustment);
    const decideDaily = vi.fn(async () => fakeDecisionOutcome);
    const previewColdStartPlan = vi.fn(async (_payload: OnboardingPayload) => fakeColdStartPreview);
    const advanceWeeklyPlan = vi.fn(
      async ({
        profile,
      }: {
        profile: ReturnType<typeof createScenarioProfile>;
      }): Promise<WeeklyAdvanceResult> => mockDataSource.advanceWeeklyPlan({ profile }),
    );

    const getDashboard = vi.fn((scenarioId: Parameters<PhoneDataSource["getDashboard"]>[0]) =>
      mockDataSource.getDashboard(scenarioId),
    );
    const recalculateNutrition = vi.fn(
      async (input: {
        scenarioId: ScenarioId;
        planVariant: "planned_workout" | "total_rest";
        currentNutrition: ReturnType<typeof createScenarioProfile>["nutrition"];
      }): Promise<RecalculatedNutritionResult> => mockDataSource.recalculateNutrition(input),
    );

    const fakeSource: PhoneDataSource = {
      getTodayIso: () => mockDataSource.getTodayIso(),
      getScenarioProfile,
      getTodayBriefing,
      replaceMissedSession,
      decideDaily,
      previewColdStartPlan,
      advanceWeeklyPlan,
      getPrescription: (input) => mockDataSource.getPrescription(input),
      getDashboard,
      recalculateNutrition,
    };

    render(
      <MockStoreProvider initialScenarioId="hybrid_optimal" dataSource={fakeSource}>
        <SeamProbe />
      </MockStoreProvider>,
    );

    expect(getScenarioProfile).toHaveBeenCalledWith("hybrid_optimal");
    expect(getTodayBriefing).toHaveBeenCalledWith("hybrid_optimal");
    expect(screen.getByTestId("probe-headline").textContent).toBe(
      "Briefing servido desde fuente inyectada",
    );

    fireEvent.click(screen.getByRole("button", { name: "Cambiar a perdida" }));
    fireEvent.click(screen.getByRole("button", { name: "Cargar reajuste" }));
    await waitFor(() => {
      expect(screen.getByTestId("probe-headline").textContent).toBe(
        "Reajuste semanal desde fuente falsa",
      );
    });
    expect(replaceMissedSession).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("probe-today-title").textContent).toBe(
      "Reajuste desde API falsa · 32 min",
    );

    fireEvent.click(screen.getByRole("button", { name: "Aceptar hoy" }));
    await waitFor(() => {
      expect(screen.getByTestId("probe-decision").textContent).toBe("accepted_change");
    });
    expect(decideDaily).toHaveBeenCalledTimes(1);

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
    expect(screen.getByTestId("probe-decision").textContent).toBe("pending");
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

  it("apiDataSource.recalculateNutrition posts to /api/v1/nutrition/recalculate and maps rest & planned responses", async () => {
    const requests: RecalculateRequest[] = [];
    const restApiResponse: ApiNutritionRecalculation = {
      as_of: "2026-12-05",
      plan_variant: "total_rest",
      nutrition: {
        bmr_kcal: 1320,
        kcal_base: 1782,
        kcal_base_goal: 1782,
        weekly_bank_adj_kcal: 0,
        kcal_reds_floor: 1550,
        kcal_today: 1782,
        reds_floor_triggered: false,
        protein_g: 115,
        carbs_g: 210,
        fat_g: 54,
        pre_workout_cho_g_range: [0, 0],
        planned_intra_cho_g_per_h_range: [0, 0],
        requires_glucose_fructose_mix: false,
        post_workout_cho_g_range: [0, 0],
        post_workout_pro_g: 0,
        delivery_mode: "pre_session_plan_only",
      },
    };
    const plannedApiResponse: ApiNutritionRecalculation = {
      as_of: "2026-12-05",
      plan_variant: "planned_workout",
      nutrition: {
        bmr_kcal: 1480,
        kcal_base: 2146,
        kcal_base_goal: 2146,
        weekly_bank_adj_kcal: 0,
        kcal_reds_floor: 1850,
        kcal_today: 2680,
        reds_floor_triggered: false,
        protein_g: 136,
        carbs_g: 372,
        fat_g: 71,
        pre_workout_cho_g_range: [68, 102],
        planned_intra_cho_g_per_h_range: [30, 60],
        requires_glucose_fructose_mix: false,
        post_workout_cho_g_range: [68, 82],
        post_workout_pro_g: 27,
        delivery_mode: "pre_session_plan_only",
      },
    };

    vi.stubGlobal("fetch", async (request: Request) => {
      expect(request.url.endsWith("/api/v1/nutrition/recalculate")).toBe(true);
      expect(request.method).toBe("POST");
      const body = (await request.json()) as RecalculateRequest;
      requests.push(body);
      return new Response(
        JSON.stringify(body.plan_variant === "total_rest" ? restApiResponse : plannedApiResponse),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    client.setConfig({ fetch: globalThis.fetch });

    const source = createApiDataSource();
    const baseOptimo = createScenarioProfile("hybrid_optimal").nutrition;
    const restResult = await source.recalculateNutrition({
      scenarioId: "hybrid_optimal",
      planVariant: "total_rest",
      currentNutrition: baseOptimo,
    });
    expect(requests[0]).toEqual({
      user_id: SCENARIO_DEMO_USER_ID.hybrid_optimal,
      plan_variant: "total_rest",
    });
    expect(restResult.isRestMode).toBe(true);
    expect(restResult.nutrition.kcalTarget).toBe(1782);
    expect(restResult.nutrition.carbsG).toBe(210);
    expect(restResult.nutrition.trainingExtraKcal).toBe(0);
    expect(restResult.nutrition.preWorkoutChoRangeG).toEqual([0, 0]);
    expect(restResult.nutrition.postWorkoutProG).toBe(0);

    const baseDoble = createScenarioProfile("moderate_change").nutrition;
    const plannedResult = await source.recalculateNutrition({
      scenarioId: "moderate_change",
      planVariant: "planned_workout",
      currentNutrition: baseDoble,
    });
    expect(requests[1]).toEqual({
      user_id: SCENARIO_DEMO_USER_ID.moderate_change,
      plan_variant: "planned_workout",
    });
    expect(plannedResult.isRestMode).toBe(false);
    expect(plannedResult.nutrition.kcalTarget).toBe(2680);
    expect(plannedResult.nutrition.carbsG).toBe(372);
    expect(plannedResult.nutrition.trainingExtraKcal).toBe(534);
    expect(plannedResult.nutrition.preWorkoutChoRangeG).toEqual([68, 102]);
    expect(plannedResult.nutrition.postWorkoutProG).toBe(27);
  });

  it("apiDataSource.recalculateNutrition throws honest Spanish NutritionRecalculateApiError on 503 and 404", async () => {
    const base = createScenarioProfile("hybrid_optimal").nutrition;
    const source = createApiDataSource();

    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(JSON.stringify({ detail: "SERVICE_UNAVAILABLE" }), {
          status: 503,
          headers: { "content-type": "application/json" },
        }),
    );
    client.setConfig({ fetch: globalThis.fetch });

    await expect(
      source.recalculateNutrition({
        scenarioId: "hybrid_optimal",
        planVariant: "total_rest",
        currentNutrition: base,
      }),
    ).rejects.toMatchObject({
      name: NutritionRecalculateApiError.name,
      status: 503,
      message: NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE,
    });

    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(JSON.stringify({ detail: "PROFILE_NOT_FOUND" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        }),
    );
    client.setConfig({ fetch: globalThis.fetch });

    await expect(
      source.recalculateNutrition({
        scenarioId: "moderate_change",
        planVariant: "planned_workout",
        currentNutrition: base,
      }),
    ).rejects.toMatchObject({
      name: NutritionRecalculateApiError.name,
      status: 404,
      message: NUTRITION_RECALCULATE_VALIDATION_ERROR_MESSAGE,
    });
  });

  it("mockDataSource.recalculateNutrition drops workout extra on total_rest and restores on planned_workout", async () => {
    const base = createScenarioProfile("hybrid_optimal").nutrition;
    const rest = await mockDataSource.recalculateNutrition({
      scenarioId: "hybrid_optimal",
      planVariant: "total_rest",
      currentNutrition: base,
    });
    expect(rest.isRestMode).toBe(true);
    expect(rest.nutrition.kcalTarget).toBe(base.kcalRest);
    expect(rest.nutrition.kcalTarget).toBeLessThan(base.kcalTarget);
    expect(rest.nutrition.carbsG).toBeLessThan(base.carbsG);
    expect(rest.nutrition.trainingExtraKcal).toBe(0);

    const restored = await mockDataSource.recalculateNutrition({
      scenarioId: "hybrid_optimal",
      planVariant: "planned_workout",
      currentNutrition: rest.nutrition,
    });
    expect(restored.isRestMode).toBe(false);
    expect(restored.nutrition.kcalTarget).toBe(base.kcalTarget);
    expect(restored.nutrition.carbsG).toBe(base.carbsG);
    expect(restored.nutrition.trainingExtraKcal).toBeGreaterThan(0);
  });
});

const SAMPLE_API_PRESCRIPTION: ApiDailyPrescription = {
  prescription_date: "2026-12-05",
  plan_variant: "planned_workout",
  source_mode: "precalculated",
  decision_status: "rest",
  discipline: "rest",
  session_title: "Descanso obligatorio por veto de seguridad",
  duration_min: 0,
  target_intensity: "Sin entrenamiento",
  max_allowed_zone: "Z2",
  safety_flags: ["VETO_Z4_Z5", "MODULATE_TO_Z2"],
  workout_blocks: [],
  training_session: {
    run_segments: [],
    strength_exercises: [],
    mobility_min: 0,
    session_date: "2026-12-05",
    discipline: "rest",
    session_kind: "rest",
    title: "Descanso obligatorio por veto de seguridad",
    decision_status: "rest",
    safety_flags: ["VETO_Z4_Z5"],
    parts: [],
    duration_min: 0,
  },
  nutrition_snapshot: {
    kcal_today: 2060,
    protein_g: 132,
    carbs_g: 235,
    fat_g: 64,
    pre_workout_cho_g_range: [0, 0],
    planned_intra_cho_g_per_h_range: [0, 0],
    post_workout_cho_g_range: [0, 0],
    post_workout_pro_g: 25,
    reds_floor_triggered: false,
  },
  physiology_snapshot: {
    fitness_score: 52,
    hrv_status: "critical",
    z_score_today: -2.1,
    rhr_delta_bpm: 6,
    sleep_hours_today: 4.75,
    acwr: 1.42,
    acwr_status: "caution",
    monotony_7d: 1.6,
    last_session_rpe: 8,
    post_session_rating: 2,
    history_days: 14,
  },
  citations: [
    {
      chunk_id: "vfc-metaanalisis-recuperacion/interpretar-tendencias",
      source_title: "Variabilidad cardíaca para modular la carga",
      section_title: "Interpretar tendencias",
      excerpt: "Un descenso de la VHR bajo el margen (SWC) aconseja evitar Z4 y Z5.",
      rrf_score: 0.032,
      cosine_similarity: 0.89,
      references: [
        {
          pmid: "26909534",
          citation: "Vesterinen V et al. Med Sci Sports Exerc. 2016;48(7):1347-1354",
          doi: "10.1249/MSS.0000000000000910",
        },
      ],
    },
    {
      chunk_id: "gestion-carga-coi/evitar-picos",
      source_title: "Gestión de la carga de entrenamiento y ACWR",
      section_title: "Evitar picos bruscos",
      excerpt: "Controlar el ACWR evita sobrecargas.",
      rrf_score: 0.03,
      cosine_similarity: 0.84,
      references: [
        {
          pmid: "26909534",
          citation: "Vesterinen V et al. Med Sci Sports Exerc. 2016;48(7):1347-1354",
          doi: "10.1249/MSS.0000000000000910",
        },
        {
          pmid: "24550842",
          citation: "Stöggl T, Sperlich B. Front Physiol. 2014;5:33",
          doi: null,
        },
      ],
    },
  ],
  coach_rationale:
    "VHR crítica y menos de 5 horas de sueño: se prioriza el descanso para proteger la recuperación.",
  ai_disclaimer: "Generado por IA · Orientación deportiva, no consejo médico",
  llm_provider: "local_openai_compatible",
  llm_model: "qwen3.5-9b-coach",
  template_keys: ["veto_critical_hrv_sleep"],
  from_fallback: false,
};

describe("prescriptionMapper & apiDataSource.getPrescription (CU-04, RF-10)", () => {
  it("maps demo scenarios to backend demo user IDs and returns null for onboarding", () => {
    expect(resolveDemoUserId("hybrid_optimal")).toBe("demo-optimo");
    expect(resolveDemoUserId("fatigue_veto")).toBe("demo-fatiga");
    expect(resolveDemoUserId("moderate_change")).toBe("demo-doble");
    expect(resolveDemoUserId("missed_session")).toBe("demo-inicio");
    expect(resolveDemoUserId("onboarding")).toBeNull();
  });

  it("maps a generated DailyPrescription fixture into CoachPrescription and deduplicates references", () => {
    const mapped = mapApiPrescriptionToView(SAMPLE_API_PRESCRIPTION, "demo-fatiga");
    expect(mapped.userId).toBe("demo-fatiga");
    expect(mapped.sessionTitle).toBe("Descanso obligatorio por veto de seguridad");
    expect(mapped.safetyFlags).toEqual(["VETO_Z4_Z5", "MODULATE_TO_Z2"]);
    expect(mapped.citations).toHaveLength(2);
    expect(mapped.aiDisclaimer).toBe("Generado por IA · Orientación deportiva, no consejo médico");

    const uniqueRefs = collectUniqueReferences(mapped.citations);
    expect(uniqueRefs).toHaveLength(2);
    expect(uniqueRefs.map((ref) => ref.pmid)).toEqual(["26909534", "24550842"]);
  });

  it("builds safe HTTPS DOI and PubMed links and rejects unsafe URLs", () => {
    expect(
      buildReferenceLink({
        pmid: "26909534",
        citation: "Vesterinen V et al.",
        doi: "10.1249/MSS.0000000000000910",
      }),
    ).toEqual({
      href: "https://doi.org/10.1249/MSS.0000000000000910",
      label: "DOI 10.1249/MSS.0000000000000910",
      kind: "doi",
    });

    expect(
      buildReferenceLink({
        pmid: "24550842",
        citation: "Stöggl T, Sperlich B.",
        doi: null,
      }),
    ).toEqual({
      href: "https://pubmed.ncbi.nlm.nih.gov/24550842/",
      label: "PubMed 24550842",
      kind: "pubmed",
    });

    expect(
      buildReferenceLink({
        pmid: "bad-id",
        citation: "Unsafe",
        doi: "javascript:alert(1)",
      }),
    ).toBeNull();
  });

  it("calls POST /api/v1/coach/prescribe-demo via generated client and maps the response", async () => {
    const requestedUrls: string[] = [];
    const requests: { method: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", async (request: Request) => {
      requestedUrls.push(request.url);
      requests.push({ method: request.method, body: await request.json() });
      return jsonResponse(200, SAMPLE_API_PRESCRIPTION);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const source = createApiDataSource();
    const result = await source.getPrescription({
      userId: "demo-fatiga",
      planVariant: "planned_workout",
    });

    expect(requestedUrls).toHaveLength(1);
    expect(requestedUrls[0]).toContain("/api/v1/coach/prescribe-demo");
    expect(requests[0]).toEqual({
      method: "POST",
      body: { user_id: "demo-fatiga", plan_variant: "planned_workout" },
    });
    expect(result.sessionTitle).toBe("Descanso obligatorio por veto de seguridad");
    expect(result.citations).toHaveLength(2);
  });

  it("throws PrescriptionApiError with honest Spanish copy on network error, 503, and 404", async () => {
    const source = createApiDataSource();

    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.getPrescription({ userId: "demo-optimo" })).rejects.toMatchObject({
      name: "PrescriptionApiError",
      message: PRESCRIPTION_NETWORK_ERROR_MESSAGE,
      status: null,
    });

    vi.stubGlobal("fetch", async () => jsonResponse(503, { detail: "SERVICE_UNAVAILABLE" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.getPrescription({ userId: "demo-optimo" })).rejects.toBeInstanceOf(
      PrescriptionApiError,
    );

    vi.stubGlobal("fetch", async () => jsonResponse(404, { detail: "PRESCRIPTION_NOT_FOUND" }));
    client.setConfig({ fetch: globalThis.fetch });
    await expect(source.getPrescription({ userId: "demo-optimo" })).rejects.toMatchObject({
      name: "PrescriptionApiError",
      message: PRESCRIPTION_NOT_FOUND_ERROR_MESSAGE,
      status: 404,
    });
  });

  it("re-fetches dashboard when switchScenario is called with the already-active scenario", async () => {
    const getDashboard = vi.fn((scenarioId: Parameters<PhoneDataSource["getDashboard"]>[0]) =>
      mockDataSource.getDashboard(scenarioId),
    );
    const source: PhoneDataSource = {
      ...mockDataSource,
      getDashboard,
    };

    render(
      <MockStoreProvider initialScenarioId="hybrid_optimal" dataSource={source}>
        <ActiveScenarioProbe />
      </MockStoreProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("dash-status").textContent).toBe("ready");
    });
    expect(getDashboard).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Reseleccionar activo" }));
    await waitFor(() => {
      expect(getDashboard).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId("dash-status").textContent).toBe("ready");
    });
  });
});

function ActiveScenarioProbe() {
  const { state, switchScenario } = useMockStore();
  return (
    <div>
      <span data-testid="dash-status">{state.dashboardStatus}</span>
      <button type="button" onClick={() => switchScenario("hybrid_optimal")}>
        Reseleccionar activo
      </button>
    </div>
  );
}
