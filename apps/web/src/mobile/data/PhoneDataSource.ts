import type { PlanAdvanceRequest } from "../../api/client";
import type {
  DailyBriefingState,
  DayPlanItem,
  DiscardedMissedSessionDetail,
  MissedSessionOutcome,
  OnboardingPayload,
  PlanPreview,
  ReallocatedMissedSessionDetail,
  ScenarioId,
  ScenarioProfile,
  WeekdayKey,
  WeeklyAdvanceResult,
} from "../types";

export type {
  DiscardedMissedSessionDetail,
  MissedSessionOutcome,
  PlanPreview,
  ReallocatedMissedSessionDetail,
  WeeklyAdvanceResult,
};

export interface WeeklyAdvanceInput {
  profile: ScenarioProfile;
  requestOverride?: Partial<PlanAdvanceRequest>;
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
 * Data-access seam consumed by MockStoreContext so screens stay decoupled
 * from whether data comes from the generated OpenAPI client or mock fixtures.
 */
export interface PhoneDataSource {
  /** Load the scenario profile and its current 4-week plan snapshot. */
  getScenarioProfile(scenarioId: ScenarioId): ScenarioProfile;

  /** Build the cold-start 4-week plan preview and Day-1 briefing from onboarding answers. */
  previewColdStartPlan(payload: OnboardingPayload): Promise<PlanPreview>;

  /** Read today's daily briefing for the active scenario. */
  getTodayBriefing(scenarioId: ScenarioId): DailyBriefingState;

  /** Compute the missed-session week adjustment when applicable, or null if none applies. */
  getMissedSessionAdjustment(input: MissedSessionAdjustmentInput): MissedSessionAdjustment | null;

  /** Advance the active 4-week plan by one week (CU-08, stateless). */
  advanceWeeklyPlan(input: WeeklyAdvanceInput): Promise<WeeklyAdvanceResult>;
}
