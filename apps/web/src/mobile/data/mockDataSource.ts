import type {
  AdvanceOutlineWeek,
  AdvanceReason,
  Alternative as ApiAlternative,
  DailyDecision as ApiDailyDecision,
  GymRoutine as ApiGymRoutine,
  PlanAdvance as ApiPlanAdvance,
  PlanPreview as ApiPlanPreview,
  Weekday as ApiWeekday,
  DropReason,
  PlanAdvanceRequest,
  PlannedSessionKind,
  PreviewDay,
  ReplaceMissed,
  ReplacementSession,
  SafetyFlag,
  WeekKind,
} from "../../api/client";
import { addDaysIso, CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import { createScenarioProfile } from "../scenarios";
import type {
  DailyBriefingState,
  DailyDecisionOutcome,
  MissedSessionAdjustment,
  OnboardingPayload,
  PlanPreview,
  ScenarioId,
  ScenarioProfile,
  WeeklyAdvanceResult,
} from "../types";
import { mapApiDailyDecisionToOutcome, mapDecideDailyInputToRequest } from "./dailyDecisionMapper";
import { mapApiReplaceMissedToAdjustment } from "./missedSessionMapper";
import type {
  DecideDailyInput,
  PhoneDataSource,
  ReplaceMissedSessionInput,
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

const WEEKDAYS_FROM_MONDAY: readonly ApiWeekday[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const RUN_DAY_KINDS = new Set<PlannedSessionKind>([
  "easy_run",
  "quality_run",
  "interval_run",
  "long_run",
  "double_run_strength",
]);

const HARD_KINDS = new Set<PlannedSessionKind>(["quality_run", "interval_run", "long_run"]);

const INTENSITY_KINDS = new Set<PlannedSessionKind>(["quality_run", "interval_run"]);

const P0_SAFETY_FLAGS = new Set<SafetyFlag>([
  "SEVERE_BIOMETRIC_ANOMALY",
  "VETO_Z4_Z5",
  "OVERLOAD_SPIKE",
]);

const ZONE_RANK = {
  REST: 0,
  Z1: 1,
  Z2: 2,
  Z3: 3,
  Z4: 4,
  Z5: 5,
} as const;

type ZoneKey = keyof typeof ZONE_RANK;

const FLAG_ZONE_LIMIT: Partial<Record<SafetyFlag, ZoneKey>> = {
  SEVERE_BIOMETRIC_ANOMALY: "REST",
  VETO_Z4_Z5: "Z1",
  OVERLOAD_SPIKE: "Z2",
  MODULATE_TO_Z2: "Z2",
  COLD_START_SAFE: "Z3",
};

const ALTERNATIVE_ZONE: Record<ApiAlternative, ZoneKey> = {
  rest: "REST",
  mobility: "Z1",
  walk: "Z1",
  easy_run_z2: "Z2",
  full_gym: "Z5",
};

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

function buildFixtureReplaceMissed(input: ReplaceMissedSessionInput): ReplaceMissed {
  const { request } = input;
  const missed =
    request.sessions.find((s) => s.weekday === request.missed_day) ??
    ({ weekday: request.missed_day, kind: "easy_run", minutes: 30 } satisfies ReplacementSession);
  const others = request.sessions.filter((s) => s.weekday !== request.missed_day);
  const occupied = new Map<number, ReplacementSession>(
    others.map((s) => [WEEKDAYS_FROM_MONDAY.indexOf(s.weekday), s]),
  );
  const availableSet = new Set(request.available_days.map((d) => WEEKDAYS_FROM_MONDAY.indexOf(d)));
  const vetoedSet = new Set(
    (request.vetoed_days ?? []).map((d) => WEEKDAYS_FROM_MONDAY.indexOf(d)),
  );
  const missedIndex = WEEKDAYS_FROM_MONDAY.indexOf(request.missed_day);
  const otherRunMinutes = others
    .filter((s) => RUN_DAY_KINDS.has(s.kind))
    .reduce((acc, s) => acc + (s.minutes ?? 0), 0);

  if (otherRunMinutes + (missed.minutes ?? 0) > request.volume_cap_minutes) {
    return {
      action: "dropped",
      missed,
      new_day: null,
      reason: "volume_cap",
      sessions: others,
    };
  }

  const rejections: DropReason[] = [];
  for (let day = missedIndex + 1; day < 7; day += 1) {
    if (!availableSet.has(day)) continue;
    if (occupied.has(day)) {
      rejections.push("no_free_slot");
      continue;
    }
    if (vetoedSet.has(day)) {
      rejections.push("safety_veto");
      continue;
    }
    const prevHard = HARD_KINDS.has(occupied.get(day - 1)?.kind ?? "rest");
    const nextHard = HARD_KINDS.has(occupied.get(day + 1)?.kind ?? "rest");
    if (HARD_KINDS.has(missed.kind) && (prevHard || nextHard)) {
      rejections.push("hard_spacing");
      continue;
    }

    const newDay = WEEKDAYS_FROM_MONDAY[day] ?? "sunday";
    const moved: ReplacementSession = {
      weekday: newDay,
      kind: missed.kind,
      minutes: missed.minutes ?? 0,
    };
    const nextSessions = [...others, moved].sort(
      (a, b) => WEEKDAYS_FROM_MONDAY.indexOf(a.weekday) - WEEKDAYS_FROM_MONDAY.indexOf(b.weekday),
    );
    return {
      action: "moved",
      missed,
      new_day: newDay,
      reason: null,
      sessions: nextSessions,
    };
  }

  let reason: DropReason = "no_free_slot";
  if (rejections.includes("hard_spacing")) {
    reason = "hard_spacing";
  } else if (rejections.includes("safety_veto")) {
    reason = "safety_veto";
  }

  return {
    action: "dropped",
    missed,
    new_day: null,
    reason,
    sessions: others,
  };
}

function buildFixtureDailyDecision(input: DecideDailyInput): ApiDailyDecision {
  const req = mapDecideDailyInputToRequest(input);
  const flags = req.safety_flags ?? [];
  const hasP0 = flags.some((flag) => P0_SAFETY_FLAGS.has(flag));
  const maxZone = flags.reduce<ZoneKey>((lowest, flag) => {
    const limit = FLAG_ZONE_LIMIT[flag];
    if (!limit) return lowest;
    return ZONE_RANK[limit] < ZONE_RANK[lowest] ? limit : lowest;
  }, "Z5");

  let proposedKind: PlannedSessionKind = req.saved_kind;
  if (hasP0 && req.saved_kind !== "rest") {
    proposedKind = "rest";
  } else if (maxZone !== "Z5" && INTENSITY_KINDS.has(req.saved_kind)) {
    proposedKind = "easy_run";
  }

  const log =
    req.alternative && req.duration_min !== undefined && req.duration_min !== null && req.effort
      ? {
          alternative: req.alternative,
          duration_min: req.duration_min,
          effort: req.effort,
          against_recommendation: ZONE_RANK[ALTERNATIVE_ZONE[req.alternative]] > ZONE_RANK[maxZone],
        }
      : null;

  return {
    saved_kind: req.saved_kind,
    proposed_kind: proposedKind,
    adjusted_by_safety: proposedKind !== req.saved_kind,
    against_recommendation: Boolean(log?.against_recommendation),
    log,
    stored_plan_changed: false,
  };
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

  async replaceMissedSession(input: ReplaceMissedSessionInput): Promise<MissedSessionAdjustment> {
    return mapApiReplaceMissedToAdjustment(buildFixtureReplaceMissed(input), input);
  },

  async decideDaily(input: DecideDailyInput): Promise<DailyDecisionOutcome> {
    return mapApiDailyDecisionToOutcome(buildFixtureDailyDecision(input));
  },

  async advanceWeeklyPlan(input: WeeklyAdvanceInput): Promise<WeeklyAdvanceResult> {
    const request = buildPlanAdvanceRequest(input.profile, input.requestOverride);
    return mapApiPlanAdvanceToView(buildFixtureApiPlanAdvance(request), input.profile, request);
  },
};
