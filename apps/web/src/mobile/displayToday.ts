import { CANONICAL_MOCK_DATE_ISO } from "./onboarding/dateUtils";
import { isDemoScenario, type ScenarioId } from "./types";

/** The fixed weigh-in time of the demo profiles' weight log fixture. */
export const DEMO_WEIGH_IN_TIME = "07:35";

/**
 * The day every date label of a profile counts from: the demo profiles stay on the demo API's
 * `as_of` (CANONICAL_MOCK_DATE_ISO); the user-created profile lives on the data source's today.
 */
export function resolveDisplayTodayIso(scenarioId: ScenarioId, todayIso: string): string {
  return isDemoScenario(scenarioId) ? CANONICAL_MOCK_DATE_ISO : todayIso;
}

/** "HH:MM" in the device's local time. */
export function formatLocalTimeHm(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/** The weigh-in time a new entry shows: the real local time for the user, the fixture for demos. */
export function resolveWeighInTime(scenarioId: ScenarioId, now: Date): string {
  return isDemoScenario(scenarioId) ? DEMO_WEIGH_IN_TIME : formatLocalTimeHm(now);
}
