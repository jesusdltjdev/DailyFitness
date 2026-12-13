import type {
  GymRoutine as ApiGymRoutine,
  PlanPreview as ApiPlanPreview,
  Weekday as ApiWeekday,
  PreviewDay,
} from "../../api/client";
import { addDaysIso, CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import { createScenarioProfile, DISCARDED_MISSED_SESSION_DETAIL } from "../scenarios";
import {
  type DailyBriefingState,
  type MissedSessionOutcome,
  type OnboardingPayload,
  type PlanPreview,
  type ScenarioId,
  type ScenarioProfile,
  WEEKDAY_NAMES,
} from "../types";
import type {
  MissedSessionAdjustment,
  MissedSessionAdjustmentInput,
  PhoneDataSource,
} from "./PhoneDataSource";
import { mapApiPlanPreviewToView, mapOnboardingPayloadToRequest } from "./planPreviewMapper";

const WEEKDAYS_FROM_SUNDAY: readonly ApiWeekday[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

function weekdayOfIso(isoDate: string): ApiWeekday {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utcDay = new Date(Date.UTC(y ?? 2026, (m ?? 12) - 1, d ?? 4, 12, 0, 0)).getUTCDay();
  return WEEKDAYS_FROM_SUNDAY[utcDay] ?? "friday";
}

/**
 * Lightweight deterministic fixture builder for Storybook / unit tests that opt into mockDataSource.
 * Production onboarding always calls POST /api/v1/plans/preview via apiDataSource.
 */
function buildFixtureApiPlanPreview(payload: OnboardingPayload): ApiPlanPreview {
  const req = mapOnboardingPayloadToRequest(payload, CANONICAL_MOCK_DATE_ISO);
  const available = new Set<ApiWeekday>(req.available_days);
  const gymRoutines: ApiGymRoutine[] = req.gym ? ["full_body_a", "full_body_b"] : [];

  let gymIndex = 0;
  const days = Array.from({ length: 7 }, (_, offset): PreviewDay => {
    const dayIso = addDaysIso(CANONICAL_MOCK_DATE_ISO, offset);
    const weekday = weekdayOfIso(dayIso);

    if (offset === 0) {
      if (req.focus === "muscle" && req.gym) {
        gymIndex += 1;
        return {
          day: dayIso,
          weekday,
          kind: "strength",
          zone: null,
          run_minutes: 0,
          routine: "full_body_a",
          safety_adjusted: false,
        };
      }
      return {
        day: dayIso,
        weekday,
        kind: "easy_run",
        zone: "Z2",
        run_minutes: 30,
        routine: null,
        safety_adjusted: false,
      };
    }

    if (!available.has(weekday)) {
      return {
        day: dayIso,
        weekday,
        kind: "rest",
        zone: null,
        run_minutes: 0,
        routine: null,
        safety_adjusted: false,
      };
    }

    if (req.long_run_day === weekday) {
      return {
        day: dayIso,
        weekday,
        kind: "long_run",
        zone: "Z2",
        run_minutes: req.weekly_volume === "0_10" ? 40 : 50,
        routine: null,
        safety_adjusted: false,
      };
    }

    if (req.gym && gymIndex < gymRoutines.length) {
      const routine = gymRoutines[gymIndex] ?? "full_body_a";
      gymIndex += 1;
      return {
        day: dayIso,
        weekday,
        kind: "strength",
        zone: null,
        run_minutes: 0,
        routine,
        safety_adjusted: false,
      };
    }

    return {
      day: dayIso,
      weekday,
      kind: "easy_run",
      zone: "Z2",
      run_minutes: 35,
      routine: null,
      safety_adjusted: false,
    };
  }) as ApiPlanPreview["days"];

  return {
    start: CANONICAL_MOCK_DATE_ISO,
    goal: req.goal,
    race_date: req.race_date ?? null,
    block_count: req.race_date ? 4 : 1,
    weeks: [
      {
        index: 0,
        start: CANONICAL_MOCK_DATE_ISO,
        focus: "calibration",
        volume_factor: 0.85,
        block: 1,
      },
      {
        index: 1,
        start: addDaysIso(CANONICAL_MOCK_DATE_ISO, 7),
        focus: "build",
        volume_factor: 1.0,
        block: 1,
      },
      {
        index: 2,
        start: addDaysIso(CANONICAL_MOCK_DATE_ISO, 14),
        focus: "build",
        volume_factor: 1.08,
        block: 1,
      },
      {
        index: 3,
        start: addDaysIso(CANONICAL_MOCK_DATE_ISO, 21),
        focus: "deload",
        volume_factor: 0.7,
        block: 1,
      },
    ],
    days,
    gym_routines: gymRoutines,
    flags: {
      short_notice: false,
      few_days: req.available_days.length < 3,
      safety_adjusted_today: false,
    },
  };
}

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

  async previewColdStartPlan(payload: OnboardingPayload): Promise<PlanPreview> {
    return mapApiPlanPreviewToView(buildFixtureApiPlanPreview(payload), payload);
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
