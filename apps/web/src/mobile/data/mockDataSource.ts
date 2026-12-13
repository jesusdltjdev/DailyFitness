import type {
  AdvanceOutlineWeek,
  AdvanceReason,
  GymRoutine as ApiGymRoutine,
  PlanAdvance as ApiPlanAdvance,
  PlanPreview as ApiPlanPreview,
  Weekday as ApiWeekday,
  PlanAdvanceRequest,
  PreviewDay,
  WeekKind,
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
  type WeeklyAdvanceResult,
} from "../types";
import type {
  MissedSessionAdjustment,
  MissedSessionAdjustmentInput,
  PhoneDataSource,
  WeeklyAdvanceInput,
} from "./PhoneDataSource";
import {
  buildPlanAdvanceRequest,
  buildRollingLookaheadWeek,
  mapApiPlanAdvanceToView,
} from "./planAdvanceMapper";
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

function buildFixtureApiPlanAdvance(request: PlanAdvanceRequest): ApiPlanAdvance {
  const head = request.outline[0] ?? {
    start: addDaysIso(CANONICAL_MOCK_DATE_ISO, 7),
    kind: "build" as const,
    volume_factor: 1.0,
  };
  const rest = request.outline.slice(1);
  const historyWeeks = request.weekly_load_au.filter((load) => load > 0).length;
  const reasons: AdvanceReason[] = [];

  let kind: WeekKind = head.kind;
  if (kind === "build" && request.finished.consecutive_build_weeks >= 3) {
    kind = "deload";
    reasons.push("deload_after_load_weeks");
  }

  let factor = head.volume_factor;
  if (kind === "deload") {
    factor = 0.7;
  } else if (kind === "taper") {
    reasons.push("taper_keeps_intensity");
  } else {
    if (request.acwr_status === "spike") {
      factor = Math.min(factor, 0.8);
      reasons.push("acwr_spike");
    } else if (request.acwr_status === "caution") {
      factor = Math.min(factor, 0.95);
      reasons.push("acwr_caution");
    }
    if (historyWeeks < 4 && factor > 1.0) {
      factor = 1.0;
      reasons.push("short_history");
    }
  }

  const unfulfilled =
    request.finished.sessions_planned > 0 &&
    request.finished.sessions_done / request.finished.sessions_planned < 0.5;
  if (kind !== "deload" && factor > request.finished.volume_factor && unfulfilled) {
    factor = request.finished.volume_factor;
    reasons.push("unfulfilled_week");
  }

  const nextOutline: AdvanceOutlineWeek[] = [...rest];
  const appended = buildRollingLookaheadWeek([head, ...rest], request.race_date ?? null);
  if (appended) {
    nextOutline.push(appended);
  }

  return {
    next_week: {
      start: head.start,
      kind,
      volume_factor: Math.round(factor * 100) / 100,
      keep_intensity: kind !== "build",
      reasons,
    },
    outline: nextOutline,
    history_weeks_used: historyWeeks,
  };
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

  async advanceWeeklyPlan(input: WeeklyAdvanceInput): Promise<WeeklyAdvanceResult> {
    const request = buildPlanAdvanceRequest(input.profile, input.requestOverride);
    return mapApiPlanAdvanceToView(buildFixtureApiPlanAdvance(request), input.profile, request);
  },
};
