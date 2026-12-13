import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type MissedSessionAdjustment,
  mockDataSource,
  type PhoneDataSource,
  type PlanPreview,
} from "../data";
import {
  createInitialMockState,
  createMockStoreReducer,
  MockStoreProvider,
  useMockStore,
} from "../MockStoreContext";
import { buildColdStartPlan } from "../onboarding/coldStartPlan";
import { createScenarioProfile, DEMO_SCENARIO_IDS } from "../scenarios";
import type { OnboardingPayload, ScenarioId } from "../types";

afterEach(() => {
  cleanup();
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

  it("wraps buildColdStartPlan identically for onboarding payloads", () => {
    const payloads: OnboardingPayload[] = [
      SAMPLE_ONBOARDING_PAYLOAD,
      {
        focus: "health",
        goal: "fitness",
        raceDate: null,
        availableDays: ["L", "X", "V"],
        longRunDay: "V",
        hasGymAccess: false,
        runnerLevel: "beginner",
        weeklyVolume: "0_10",
      },
      {
        focus: "muscle",
        goal: "fitness",
        raceDate: null,
        availableDays: ["L", "M", "J", "S"],
        longRunDay: "S",
        hasGymAccess: true,
        runnerLevel: "experienced",
        weeklyVolume: "25_40",
      },
    ];

    for (const payload of payloads) {
      expect(mockDataSource.previewColdStartPlan(payload)).toEqual(buildColdStartPlan(payload));
    }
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

    // When no day is reallocated and no preset outcome is forced, mockDataSource returns "discarded"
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
      <button type="button" onClick={() => switchScenario("missed_session")}>
        Cambiar a perdida
      </button>
      <button type="button" onClick={() => resetScenario()}>
        Reiniciar
      </button>
      <button type="button" onClick={() => completeOnboarding(SAMPLE_ONBOARDING_PAYLOAD)}>
        Completar alta
      </button>
    </div>
  );
}

describe("MockStoreProvider with injected fake PhoneDataSource", () => {
  it("reads initial briefing, missed-session adjustment, switch/reset, and onboarding preview from the injected source", () => {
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
    const previewColdStartPlan = vi.fn((_payload: OnboardingPayload) => fakeColdStartPreview);

    const fakeSource: PhoneDataSource = {
      getScenarioProfile,
      getTodayBriefing,
      getMissedSessionAdjustment,
      previewColdStartPlan,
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
    expect(screen.getByTestId("probe-headline").textContent).toBe(
      "Plan inicial desde fuente falsa",
    );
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

  it("wires createMockStoreReducer to the injected dataSource", () => {
    const previewSpy = vi.fn((payload: OnboardingPayload) => buildColdStartPlan(payload));
    const fakeSource: PhoneDataSource = {
      ...mockDataSource,
      previewColdStartPlan: previewSpy,
    };

    const reducer = createMockStoreReducer(fakeSource);
    const state = createInitialMockState("onboarding", fakeSource);
    const next = reducer(state, {
      type: "COMPLETE_ONBOARDING",
      payload: SAMPLE_ONBOARDING_PAYLOAD,
    });

    expect(previewSpy).toHaveBeenCalledOnce();
    expect(previewSpy).toHaveBeenCalledWith(SAMPLE_ONBOARDING_PAYLOAD);
    expect(next.profile.onboardingCompleted).toBe(true);
  });
});
