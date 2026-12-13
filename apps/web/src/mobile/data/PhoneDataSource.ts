import type {
  DailyBriefingState,
  DayPlanItem,
  DiscardedMissedSessionDetail,
  MissedSessionOutcome,
  OnboardingPayload,
  ReallocatedMissedSessionDetail,
  ScenarioId,
  ScenarioProfile,
  WeekdayKey,
  WeekOutline,
} from "../types";

export type { DiscardedMissedSessionDetail, MissedSessionOutcome, ReallocatedMissedSessionDetail };

export interface PlanPreview {
  week1Days: DayPlanItem[];
  fourWeekOutline: WeekOutline[];
  briefing: DailyBriefingState;
}

export interface MissedSessionAdjustmentInput {
  scenarioId: ScenarioId;
  week1Days: readonly DayPlanItem[];
  briefing: DailyBriefingState;
  availableDays: readonly WeekdayKey[];
}

export interface MissedSessionAdjustment {
  week1Days: DayPlanItem[];
  briefing: DailyBriefingState;
  detail: MissedSessionOutcome;
}

/**
 * Data-access seam consumed by MockStoreContext so later steps can swap
 * in-memory mock data for the generated OpenAPI client without touching screens.
 */
export interface PhoneDataSource {
  /** Load the scenario profile and its current 4-week plan snapshot. */
  getScenarioProfile(scenarioId: ScenarioId): ScenarioProfile;

  /** Build the cold-start 4-week plan preview and Day-1 briefing from onboarding answers. */
  previewColdStartPlan(payload: OnboardingPayload): PlanPreview;

  /** Read today's daily briefing for the active scenario. */
  getTodayBriefing(scenarioId: ScenarioId): DailyBriefingState;

  /** Compute the missed-session week adjustment when applicable, or null if none applies. */
  getMissedSessionAdjustment(input: MissedSessionAdjustmentInput): MissedSessionAdjustment | null;
}
