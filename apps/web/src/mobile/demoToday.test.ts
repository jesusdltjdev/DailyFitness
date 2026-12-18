import { describe, expect, it } from "vitest";
import { BRIEFING_DATE_LABEL } from "./briefing/briefingModel";
import {
  formatCompactWorkoutDateEs,
  formatLongDateEs,
  getWeekdayKeyFromIso,
} from "./data/chartDateAxis";
import { DEMO_DASHBOARD_FIXTURES } from "./data/dashboardFixtures";
import { type DemoScenarioId, mapApiDashboardToView } from "./data/dashboardMapper";
import { resolveDisplayTodayIso } from "./displayToday";
import { addDaysIso, CANONICAL_MOCK_DATE_ISO } from "./onboarding/dateUtils";
import { ALL_SCENARIO_IDS, createScenarioProfile, DEMO_SCENARIO_IDS } from "./scenarios";
import { CANONICAL_MOCK_DATE } from "./types";

/** "Sáb, 5 dic" -> "Sáb 5 dic" (the week-strip label). */
function weekStripLabel(iso: string): string {
  return formatCompactWorkoutDateEs(iso).replace(",", "");
}

describe("the demo has exactly one 'today' across the phone mock and the demo API", () => {
  it("is the day the demo API dashboards are computed for (as_of)", () => {
    for (const scenarioId of DEMO_SCENARIO_IDS) {
      const fixture = DEMO_DASHBOARD_FIXTURES[scenarioId as DemoScenarioId];
      expect(fixture.as_of, scenarioId).toBe(CANONICAL_MOCK_DATE_ISO);
    }
  });

  it("derives the long header and the briefing header from the same constant", () => {
    expect(CANONICAL_MOCK_DATE).toBe(formatLongDateEs(CANONICAL_MOCK_DATE_ISO));
    expect(`${BRIEFING_DATE_LABEL} de 2026`).toBe(CANONICAL_MOCK_DATE);
    const fixture = DEMO_DASHBOARD_FIXTURES.hybrid_optimal;
    const view = mapApiDashboardToView(fixture, "hybrid_optimal");
    expect(view.headerDateLong.value).toBe(CANONICAL_MOCK_DATE);
  });

  it.each(ALL_SCENARIO_IDS)("%s: the week strip marks the same day as 'today'", (scenarioId) => {
    const days = createScenarioProfile(scenarioId).week1Days;
    const today = days.filter((day) => day.status === "today");
    expect(today).toHaveLength(1);
    expect(today[0]?.dayKey).toBe(getWeekdayKeyFromIso(CANONICAL_MOCK_DATE_ISO));
    expect(today[0]?.dateLabel).toBe(weekStripLabel(CANONICAL_MOCK_DATE_ISO));
  });

  it.each(ALL_SCENARIO_IDS)("%s: every day label matches its real calendar date", (scenarioId) => {
    const days = createScenarioProfile(scenarioId).week1Days;
    const monday = addDaysIso(CANONICAL_MOCK_DATE_ISO, -getWeekdayOffsetFromMonday());
    days.forEach((day, index) => {
      const iso = addDaysIso(monday, index);
      expect(day.dayKey).toBe(getWeekdayKeyFromIso(iso));
      expect(day.dayNumber).toBe(Number(iso.slice(8, 10)));
      expect(day.dateLabel).toBe(weekStripLabel(iso));
    });
  });

  it.each(DEMO_SCENARIO_IDS.filter((id) => id !== "onboarding"))(
    "%s: the briefing fitness equals the API dashboard fitness",
    (scenarioId) => {
      const fixture = DEMO_DASHBOARD_FIXTURES[scenarioId as DemoScenarioId];
      const { fitness } = createScenarioProfile(scenarioId);
      expect(fitness).toMatchObject({
        total: Math.round(fixture.fitness.fitness_score ?? Number.NaN),
        rest: Math.round(fixture.fitness.rest_score ?? Number.NaN),
        activity: Math.round(fixture.fitness.activity_score ?? Number.NaN),
        nutrition: Math.round(fixture.fitness.nutrition_score ?? Number.NaN),
      });
    },
  );
});

describe("only the user-created profile leaves the demo 'today'", () => {
  it.each(DEMO_SCENARIO_IDS)("%s: date labels count from the API as_of", (scenarioId) => {
    expect(resolveDisplayTodayIso(scenarioId, "2027-03-29")).toBe(CANONICAL_MOCK_DATE_ISO);
  });

  it("the briefing header constant is the demo profiles' header", () => {
    expect(BRIEFING_DATE_LABEL).toBe("Sábado, 5 de diciembre");
  });

  it("onboarding: date labels count from the data source today", () => {
    expect(resolveDisplayTodayIso("onboarding", "2027-03-29")).toBe("2027-03-29");
  });
});

function getWeekdayOffsetFromMonday(): number {
  return ["L", "M", "X", "J", "V", "S", "D"].indexOf(getWeekdayKeyFromIso(CANONICAL_MOCK_DATE_ISO));
}
