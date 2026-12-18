import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DayOverviewSlide } from "../briefing/BriefingDataSlides";
import { mockDataSource, type PhoneDataSource } from "../data";
import { type MockStoreContextValue, MockStoreProvider, useMockStore } from "../MockStoreContext";
import { CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import { createScenarioProfile, DEMO_SCENARIO_IDS } from "../scenarios";
import type { OnboardingPayload, ScenarioId } from "../types";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// A hostile day for a user-created profile: the Monday after Madrid's spring-forward night.
const USER_TODAY = "2027-03-29";
const userSource: PhoneDataSource = { ...mockDataSource, getTodayIso: () => USER_TODAY };

const PAYLOAD: OnboardingPayload = {
  focus: "run",
  goal: "10k",
  raceDate: null,
  availableDays: ["L", "X", "S"],
  longRunDay: "S",
  hasGymAccess: false,
  runnerLevel: "beginner",
  weeklyVolume: "0_10",
};

function Probe({ store }: { store: { current: MockStoreContextValue | null } }) {
  store.current = useMockStore();
  return null;
}

function renderStore(scenarioId: ScenarioId, source: PhoneDataSource = userSource) {
  const store: { current: MockStoreContextValue | null } = { current: null };
  render(
    <MockStoreProvider initialScenarioId={scenarioId} dataSource={source}>
      <Probe store={store} />
    </MockStoreProvider>,
  );
  return () => {
    if (!store.current) throw new Error("store not mounted");
    return store.current;
  };
}

describe("date labels follow the profile's own today", () => {
  it.each(DEMO_SCENARIO_IDS)("%s (demo) stays on the API as_of", (scenarioId) => {
    const store = renderStore(scenarioId);
    expect(store().displayTodayIso).toBe(CANONICAL_MOCK_DATE_ISO);
  });

  it("the user-created profile uses the data source today", () => {
    const store = renderStore("onboarding");
    expect(store().displayTodayIso).toBe(USER_TODAY);
  });

  it("dates the activity log of the user-created profile with its today", async () => {
    const store = renderStore("onboarding");
    await act(() => store().completeOnboarding(PAYLOAD));
    expect(store().state.sessionLogs[0]?.dateLabel).toBe("Lunes, 29 de marzo de 2027");
  });

  it("keeps the demo activity log on 5 December", async () => {
    const store = renderStore("hybrid_optimal");
    act(() => store().updateNutritionGoal("maintain"));
    expect(store().state.sessionLogs[0]?.dateLabel).toBe("Sábado, 5 de diciembre de 2026");
  });

  it("logs the weight of the user-created profile at the device's local time", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-03-29T21:47:00") });
    const store = renderStore("onboarding");
    act(() => store().logWeight(72.4, 14.2, false));
    expect(store().state.weightEntries[0]?.dateLabel).toBe("Hoy 21:47");
  });

  it("keeps the demo weight-log fixture time", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-03-29T21:47:00") });
    const store = renderStore("hybrid_optimal");
    act(() => store().logWeight(72.4, 14.2, false));
    expect(store().state.weightEntries[0]?.dateLabel).toBe("Hoy 07:35");
  });

  it("gives every new weight entry a unique id without reading the clock", () => {
    const store = renderStore("hybrid_optimal");
    act(() => store().logWeight(72.4, 14.2, false));
    const firstId = store().state.weightEntries[0]?.id ?? "";
    act(() => store().deleteWeightEntry("w-2"));
    act(() => store().logWeight(72.1, 14.1, false));
    const ids = store().state.weightEntries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(firstId).toMatch(/^w-\d+$/);
  });

  it("titles the briefing with the given today", () => {
    const profile = createScenarioProfile("onboarding");
    render(<DayOverviewSlide profile={profile} todayIso={USER_TODAY} />);
    expect(screen.getByText("Lunes, 29 de marzo")).toBeDefined();
    expect(screen.queryByText(/5 de diciembre/)).toBeNull();
  });
});
