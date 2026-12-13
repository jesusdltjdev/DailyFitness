import { describe, expect, it } from "vitest";
import type { Dashboard as ApiDashboard } from "../../api/client";
import { DEMO_DASHBOARD_FIXTURES } from "./dashboardFixtures";
import {
  type DemoScenarioId,
  formatChoRangeEs,
  formatLongDateEs,
  formatPaceEs,
  formatSleepDurationEs,
  getWeekDatesOf,
  mapApiDashboardToView,
  SCENARIO_TO_DEMO_USER_ID,
} from "./dashboardMapper";

describe("dashboardMapper (GET /api/v1/users/{id}/dashboard)", () => {
  it.each([
    ["hybrid_optimal", "demo-optimo", 88, "7 h 52 m", 62, 54, "1,08 · Óptima", 2247, 1767],
    ["fatigue_veto", "demo-fatiga", 45, "4 h 28 m", 32, 66, "1,56 · Pico de carga", 2683, 2683],
    ["moderate_change", "demo-doble", 82, "7 h 11 m", 83, 60, "1,17 · Óptima", 2847, 2097],
    ["missed_session", "demo-inicio", 82, "7 h 20 m", 56, 66, "1,02 · Óptima", 2798, 2508],
  ] as const satisfies ReadonlyArray<
    [DemoScenarioId, string, number, string, number, number, string, number, number]
  >)(
    "maps %s (%s) KPIs faithfully with explicit api vs illustrative sources",
    (scenarioId, expectedUserId, expectedScore, expectedSleep, expectedHrv, expectedRhr, expectedAcwr, expectedPlannedKcal, expectedRestKcal) => {
      const fixture: ApiDashboard = DEMO_DASHBOARD_FIXTURES[scenarioId];
      const vm = mapApiDashboardToView(fixture, scenarioId);

      expect(SCENARIO_TO_DEMO_USER_ID[scenarioId]).toBe(expectedUserId);
      expect(vm.userId).toBe(expectedUserId);
      expect(vm.asOf).toEqual({ value: "2026-12-05", source: "api" });
      expect(vm.headerDateLong).toEqual({
        value: "Sábado, 5 de diciembre de 2026",
        source: "api",
      });
      expect(vm.headerDateShort).toEqual({ value: "Hoy, 5 dic", source: "api" });
      expect(vm.headerWeekdayShort).toEqual({ value: "Sábado, 5 dic", source: "api" });

      // API-sourced fields
      expect(vm.fitness.total).toEqual({ value: expectedScore, source: "api" });
      expect(vm.sleep.durationLabel).toEqual({ value: expectedSleep, source: "api" });
      expect(vm.hrv.todayMs).toEqual({ value: expectedHrv, source: "api" });
      expect(vm.restingHr.todayBpm).toEqual({ value: expectedRhr, source: "api" });
      expect(vm.load.acwrLabel).toEqual({ value: expectedAcwr, source: "api" });
      expect(vm.nutrition.plannedKcal).toEqual({ value: expectedPlannedKcal, source: "api" });
      expect(vm.nutrition.restKcal).toEqual({ value: expectedRestKcal, source: "api" });
      expect(vm.sleep.sevenDayBars.source).toBe("api");
      expect(vm.sleep.sevenDayBars.value).toHaveLength(7);
      expect(vm.hrv.series7d.source).toBe("api");
      expect(vm.hrv.series14d.value).toHaveLength(14);
      expect(vm.nutrition.weekBalanceDays.source).toBe("api");
      expect(vm.nutrition.weekBalanceDays.value.find((d) => d.isToday)?.day).toBe("S");

      // Explicitly labeled illustrative fields (not in GET /users/{id}/dashboard)
      expect(vm.consistency.streakWeeks.source).toBe("illustrative");
      expect(vm.sleep.targetHours.source).toBe("illustrative");
      expect(vm.sleep.illustrativeHypnogram.source).toBe("illustrative");
      expect(vm.sleep.illustrativeStages.source).toBe("illustrative");
      expect(vm.hrv.illustrativeNightWindow.source).toBe("illustrative");
      expect(vm.restingHr.illustrativeNocturnalAvgBpm.source).toBe("illustrative");
      expect(vm.restingHr.illustrativeHrr1Min.source).toBe("illustrative");
      expect(vm.load.illustrativeCardioFatiguePct.source).toBe("illustrative");
      expect(vm.load.illustrativeCnsRecoveryPct.source).toBe("illustrative");
      expect(vm.nutrition.illustrativeHydrationL.source).toBe("illustrative");
      expect(vm.illustrativeHealthExtras.fitnessAgeYears.source).toBe("illustrative");
      expect(vm.illustrativeHealthExtras.stepsCount.source).toBe("illustrative");
      expect(vm.illustrativeHealthExtras.spo2Pct.source).toBe("illustrative");
      expect(vm.illustrativeHealthExtras.weight.source).toBe("illustrative");
    },
  );

  it("handles sparse/null API fields honestly without inventing numbers", () => {
    const base = structuredClone(DEMO_DASHBOARD_FIXTURES.missed_session);
    const sparse: ApiDashboard = {
      ...base,
      days: [
        {
          date: "2026-12-05",
          sleep_hours: null,
          sleep_efficiency_pct: null,
          hrv_ms: null,
          hr_rest_bpm: null,
          source_device: null,
          training_load_au: 0,
          nutrition: null,
        },
      ],
      workouts: [],
      fitness: {
        rest_score: null,
        nutrition_score: null,
        activity_score: null,
        fitness_score: null,
        active_weights: { rest: 0.3, nutrition: 0.3, activity: 0.4 },
        status: "insufficient_data",
      },
      hrv: {
        ...base.hrv,
        ln_hrv_today: null,
        ln_hrv_7d_mean: null,
        baseline_mean: null,
        swc1_range: null,
        swc2_range: null,
        z_score_today: null,
        rhr_delta_bpm: null,
        low_confidence: true,
        hrv_status: "calibrating",
      },
      load: {
        ...base.load,
        acwr: null,
        acwr_status: "cold_start",
      },
      nutrition: {
        ...base.nutrition,
        planned: {
          ...base.nutrition.planned,
          reds_floor_triggered: true,
          requires_glucose_fructose_mix: true,
          pre_workout_cho_g_range: [0, 0],
          planned_intra_cho_g_per_h_range: [60, 90],
          post_workout_cho_g_range: [0, 0],
          post_workout_pro_g: 0,
        },
        weekly_bank_net_kcal: 0,
        week_balance: [],
      },
    };

    const vm = mapApiDashboardToView(sparse, "missed_session");
    expect(vm.fitness.total.value).toBeNull();
    expect(vm.fitness.statusLabel.value).toBe("Sin datos");
    expect(vm.sleep.durationLabel.value).toBe("Sin datos");
    expect(vm.sleep.efficiencyPct.value).toBeNull();
    expect(vm.hrv.todayMs.value).toBeNull();
    expect(vm.hrv.basalRangeMs.value).toBeNull();
    expect(vm.hrv.basalLabel.value).toBe("Calibrando");
    expect(vm.hrv.statusLabel.value).toBe("Calibrando");
    expect(vm.restingHr.todayBpm.value).toBeNull();
    expect(vm.restingHr.statusLabel.value).toBe("Calibrando");
    expect(vm.load.acwr.value).toBeNull();
    expect(vm.load.acwrLabel.value).toBe("Calibrando");
    expect(vm.consistency.latestActivity.value).toBeNull();
    expect(vm.nutrition.intake.value).toBeNull();
    expect(vm.nutrition.redsFloorTriggered.value).toBe(true);
    expect(vm.nutrition.fueling.requiresGlucoseFructoseMix.value).toBe(true);
    expect(vm.nutrition.fueling.intraChoRangeGPerH.value).toEqual([60, 90]);
  });

  it("formats dates, sleep durations, pace, CHO ranges, and Mon-Sun week dates deterministically in es-ES", () => {
    expect(formatLongDateEs("2026-12-05")).toBe("Sábado, 5 de diciembre de 2026");
    expect(formatSleepDurationEs(7.86)).toBe("7 h 52 m");
    expect(formatSleepDurationEs(4.46, true)).toBe("4h 28m");
    expect(formatPaceEs(50, 10_000)).toBe("5:00 /km");
    expect(formatChoRangeEs([58, 115])).toBe("58–115");
    expect(formatChoRangeEs([45, 45])).toBe("45");
    expect(getWeekDatesOf("2026-12-05")).toEqual(
      ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"].concat(
        "2026-12-06",
      ),
    );
  });
});
