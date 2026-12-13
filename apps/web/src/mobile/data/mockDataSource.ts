import { buildColdStartPlan } from "../onboarding/coldStartPlan";
import { createScenarioProfile, DISCARDED_MISSED_SESSION_DETAIL } from "../scenarios";
import {
  type DailyBriefingState,
  type MissedSessionOutcome,
  type OnboardingPayload,
  type ScenarioId,
  type ScenarioProfile,
  WEEKDAY_NAMES,
} from "../types";
import type {
  MissedSessionAdjustment,
  MissedSessionAdjustmentInput,
  PhoneDataSource,
  PlanPreview,
} from "./PhoneDataSource";

function inferMissedSessionDetail(input: MissedSessionAdjustmentInput): MissedSessionOutcome {
  if (input.briefing.missedSessionAdjustment) {
    return structuredClone(input.briefing.missedSessionAdjustment);
  }

  const reallocatedDay = input.week1Days.find((day) => day.status === "reallocated");
  const missedDay = input.week1Days.find((day) => day.status === "missed");

  if (reallocatedDay) {
    const missedKey = reallocatedDay.reallocatedFrom ?? missedDay?.dayKey ?? "J";
    const missedDayLabel = WEEKDAY_NAMES[missedKey];
    const targetDayLabel = WEEKDAY_NAMES[reallocatedDay.dayKey];
    return {
      outcome: "reallocated",
      missedDayKey: missedKey,
      missedDayLabel,
      missedSessionTitle: reallocatedDay.title,
      targetDayKey: reallocatedDay.dayKey,
      targetDayLabel,
      reallocatedTitle: reallocatedDay.title,
      reallocatedSummary: `${reallocatedDay.title} pasa a hoy`,
      discardedMinorSession: {
        title: "Rodaje corto 20 min",
        reason: "Rodaje corto 20 min eliminado por margen de descanso",
      },
      gymUntouchedNote: "Tu rutina de gimnasio no cambia.",
      manualMoveLaterNote:
        "El reajuste ya está aplicado en tu semana. Más adelante podrás mover sesiones a mano en Plan sin avisos.",
    };
  }

  if (missedDay) {
    return {
      ...structuredClone(DISCARDED_MISSED_SESSION_DETAIL),
      missedDayKey: missedDay.dayKey,
      missedDayLabel: WEEKDAY_NAMES[missedDay.dayKey],
      missedSessionTitle:
        missedDay.title !== "Sesión no realizada"
          ? missedDay.title
          : DISCARDED_MISSED_SESSION_DETAIL.missedSessionTitle,
    };
  }

  return structuredClone(DISCARDED_MISSED_SESSION_DETAIL);
}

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

    const detail = inferMissedSessionDetail(input);
    const nextBriefing: DailyBriefingState = {
      ...structuredClone(input.briefing),
      missedSessionAdjustment: detail,
    };

    return {
      week1Days: structuredClone([...input.week1Days]),
      briefing: nextBriefing,
      detail,
    };
  },
};
