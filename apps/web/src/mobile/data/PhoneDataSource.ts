import type {
  Decision as ApiDecision,
  PlannedSessionKind as ApiPlannedSessionKind,
  PlanVariant as ApiPlanVariant,
  ReplaceMissedRequest as ApiReplaceMissedRequest,
  SafetyFlag as ApiSafetyFlag,
  PlanAdvanceRequest,
} from "../../api/client";
import type {
  AlternativeActivitySubmission,
  CoachPrescription,
  DailyBriefingState,
  DailyDecisionOutcome,
  DayPlanItem,
  DiscardedMissedSessionDetail,
  MissedSessionAdjustment,
  MissedSessionOutcome,
  NutritionSnapshot,
  OnboardingPayload,
  PlanPreview,
  ReallocatedMissedSessionDetail,
  ScenarioId,
  ScenarioProfile,
  WeeklyAdvanceResult,
} from "../types";
import type { DashboardViewModel, DashboardWeekHistory, DemoScenarioId } from "./dashboardMapper";
import type { RecalculatedNutritionResult } from "./nutritionRecalculationMapper";

export type {
  CoachPrescription,
  DailyDecisionOutcome,
  DashboardViewModel,
  DemoScenarioId,
  DiscardedMissedSessionDetail,
  MissedSessionAdjustment,
  MissedSessionOutcome,
  PlanPreview,
  ReallocatedMissedSessionDetail,
  RecalculatedNutritionResult,
  WeeklyAdvanceResult,
};

export interface WeeklyAdvanceInput {
  profile: ScenarioProfile;
  requestOverride?: Partial<PlanAdvanceRequest>;
  /** Real past weeks from the dashboard; the API source feeds their load into the advance. */
  weeklyHistory?: readonly DashboardWeekHistory[];
}

export interface ReplaceMissedSessionInput {
  request: ApiReplaceMissedRequest;
  week1Days: readonly DayPlanItem[];
  briefing: DailyBriefingState;
}

export interface DecideDailyInput {
  savedKind: ApiPlannedSessionKind;
  safetyFlags: readonly ApiSafetyFlag[];
  decision: ApiDecision;
  alternative?: AlternativeActivitySubmission;
}

export interface GetPrescriptionInput {
  userId: string;
  planVariant?: ApiPlanVariant;
}

export interface RecalculateNutritionInput {
  scenarioId: ScenarioId;
  planVariant: ApiPlanVariant;
  currentNutrition: NutritionSnapshot;
}

/**
 * Data-access seam consumed by MockStoreContext so screens stay decoupled
 * from whether data comes from the generated OpenAPI client or mock fixtures.
 */
export interface PhoneDataSource {
  /** The calendar today (YYYY-MM-DD) plans start from: the browser date for the API, fixed for mocks. */
  getTodayIso(): string;

  /** Load the scenario profile and its current 4-week plan snapshot. */
  getScenarioProfile(scenarioId: ScenarioId): ScenarioProfile;

  /** Build the cold-start 4-week plan preview and Day-1 briefing from onboarding answers. */
  previewColdStartPlan(payload: OnboardingPayload): Promise<PlanPreview>;

  /** Read today's daily briefing for the active scenario. */
  getTodayBriefing(scenarioId: ScenarioId): DailyBriefingState;

  /** Re-place or drop a missed running session inside its own week (CU-10). */
  replaceMissedSession(input: ReplaceMissedSessionInput): Promise<MissedSessionAdjustment>;

  /** Submit today's accept/decline decision (and optional closed-option alternative) (CU-09). */
  decideDaily(input: DecideDailyInput): Promise<DailyDecisionOutcome>;

  /** Advance the active 4-week plan by one week (CU-08, stateless). */
  advanceWeeklyPlan(input: WeeklyAdvanceInput): Promise<WeeklyAdvanceResult>;

  /** Read today's coach prescription and RAG citations for a demo profile (CU-04, RF-10). */
  getPrescription(input: GetPrescriptionInput): Promise<CoachPrescription>;

  /** Read the 14-day dashboard snapshot for a demo scenario (CU-01, RF-01, read-only). */
  getDashboard(scenarioId: DemoScenarioId): Promise<DashboardViewModel>;

  /** Stateless nutrition recalculation for reactive rest / restore (CU-05 / RF-11). */
  recalculateNutrition(input: RecalculateNutritionInput): Promise<RecalculatedNutritionResult>;
}
