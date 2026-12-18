import type { FitnessBreakdown, HealthSnapshot, ScenarioProfile } from "../types";
import type { DashboardViewModel } from "./dashboardMapper";

/** Signed "vs media" label in the same style as the scenario fixtures ("+14 min", "−1 h 26 m"). */
export function formatSleepDeltaEs(todayHours: number, avg7dHours: number): string {
  const deltaMin = Math.round(todayHours * 60) - Math.round(avg7dHours * 60);
  const sign = deltaMin < 0 ? "−" : "+";
  const abs = Math.abs(deltaMin);
  if (abs < 60) return `${sign}${abs} min vs media`;
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `${sign}${h} h vs media` : `${sign}${h} h ${m} m vs media`;
}

function syncHealth(health: HealthSnapshot, dashboard: DashboardViewModel): HealthSnapshot {
  const { sleep, hrv, restingHr, load } = dashboard;
  const todayHours = sleep.durationHours.value;
  const avgHours = sleep.avg7dHours.value;
  const basal = hrv.basalRangeMs.value;
  return {
    ...health,
    sleepDurationLabel: todayHours != null ? sleep.durationLabel.value : health.sleepDurationLabel,
    sleepDeltaLabel:
      todayHours != null && avgHours != null
        ? formatSleepDeltaEs(todayHours, avgHours)
        : health.sleepDeltaLabel,
    sleepEfficiencyPct: sleep.efficiencyPct.value ?? health.sleepEfficiencyPct,
    hrvMs: hrv.todayMs.value ?? health.hrvMs,
    hrvStatusLabel: hrv.statusLabel.value,
    hrvRangeLabel: basal ? `Rango ${basal[0]}–${basal[1]} ms` : health.hrvRangeLabel,
    restingHrBpm: restingHr.todayBpm.value ?? health.restingHrBpm,
    acwrLabel: load.acwrLabel.value,
  };
}

function syncFitness(fitness: FitnessBreakdown, dashboard: DashboardViewModel): FitnessBreakdown {
  const { total, rest, activity, nutrition, statusLabel } = dashboard.fitness;
  if (total.value == null) return fitness;
  return {
    total: total.value,
    statusLabel: statusLabel.value,
    rest: rest.value ?? fitness.rest,
    activity: activity.value ?? fitness.activity,
    nutrition: nutrition.value ?? fitness.nutrition,
  };
}

/**
 * Copies the day's measured figures from GET /users/{id}/dashboard into the profile so the
 * Briefing reads the same sleep, HRV, resting HR, ACWR and Estado físico as Resumen and Salud.
 */
export function syncProfileMetricsFromDashboard(
  profile: ScenarioProfile,
  dashboard: DashboardViewModel,
): ScenarioProfile {
  return {
    ...profile,
    fitness: syncFitness(profile.fitness, dashboard),
    health: syncHealth(profile.health, dashboard),
  };
}
