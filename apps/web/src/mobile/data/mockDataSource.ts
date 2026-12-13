import { buildColdStartPlan } from "../onboarding/coldStartPlan";
import { createScenarioProfile } from "../scenarios";
import type { DailyBriefingState, OnboardingPayload, ScenarioId, ScenarioProfile } from "../types";
import type {
  MissedSessionAdjustment,
  MissedSessionAdjustmentInput,
  PhoneDataSource,
  PlanPreview,
} from "./PhoneDataSource";

export const mockDataSource: PhoneDataSource = {
  getScenarioProfile(scenarioId: ScenarioId): ScenarioProfile {
    return createScenarioProfile(scenarioId);
  },

  previewColdStartPlan(payload: OnboardingPayload): PlanPreview {
    return buildColdStartPlan(payload);
  },

  getTodayBriefing(scenarioId: ScenarioId): DailyBriefingState {
    return createScenarioProfile(scenarioId).briefing;
  },

  getMissedSessionAdjustment(input: MissedSessionAdjustmentInput): MissedSessionAdjustment | null {
    if (input.scenarioId !== "missed_session") {
      return null;
    }

    return {
      week1Days: structuredClone([...input.week1Days]),
      briefing: structuredClone(input.briefing),
    };
  },
};
