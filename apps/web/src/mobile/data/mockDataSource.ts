import type {
  AdvanceOutlineWeek,
  AdvanceReason,
  Alternative as ApiAlternative,
  DailyDecision as ApiDailyDecision,
  DailyPrescription as ApiDailyPrescription,
  GymRoutine as ApiGymRoutine,
  NutritionRecalculation as ApiNutritionRecalculation,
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
import {
  type CoachPrescription,
  type DailyBriefingState,
  type DailyDecisionOutcome,
  type MissedSessionAdjustment,
  MOBILE_AI_NOTICE,
  type OnboardingPayload,
  type PlanPreview,
  type ScenarioId,
  type ScenarioProfile,
  type WeeklyAdvanceResult,
} from "../types";
import { mapApiDailyDecisionToOutcome, mapDecideDailyInputToRequest } from "./dailyDecisionMapper";
import { DEMO_DASHBOARD_FIXTURES } from "./dashboardFixtures";
import {
  type DashboardViewModel,
  type DemoScenarioId,
  mapApiDashboardToView,
} from "./dashboardMapper";
import { mapApiReplaceMissedToAdjustment } from "./missedSessionMapper";
import {
  mapApiNutritionRecalculationToView,
  type RecalculatedNutritionResult,
} from "./nutritionRecalculationMapper";
import type {
  DecideDailyInput,
  GetPrescriptionInput,
  PhoneDataSource,
  RecalculateNutritionInput,
  ReplaceMissedSessionInput,
  WeeklyAdvanceInput,
} from "./PhoneDataSource";
import {
  buildPlanAdvanceRequest,
  buildRollingLookaheadWeek,
  mapApiPlanAdvanceToView,
} from "./planAdvanceMapper";
import { mapApiPlanPreviewToView, mapOnboardingPayloadToRequest } from "./planPreviewMapper";
import { mapApiPrescriptionToView } from "./prescriptionMapper";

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

function buildFixtureApiPrescription(input: GetPrescriptionInput): ApiDailyPrescription {
  const isFatigue = input.userId === "demo-fatiga";
  const isDouble = input.userId === "demo-doble";
  const isRest = input.planVariant === "total_rest" || isFatigue;

  return {
    prescription_date: CANONICAL_MOCK_DATE_ISO,
    plan_variant: input.planVariant ?? "planned_workout",
    source_mode: "precalculated",
    decision_status: isRest ? "rest" : "maintain_plan",
    discipline: isRest ? "rest" : isDouble ? "hybrid" : "running",
    session_title: isFatigue
      ? "Descanso o movilidad suave por veto de seguridad"
      : isDouble
        ? "Entrenamiento híbrido: fuerza superior y rodaje Z2"
        : "Rodaje aeróbico Z2 estable",
    duration_min: isRest ? 0 : 40,
    target_intensity: isRest ? "Descanso / Z1" : "Z2 aeróbica",
    max_allowed_zone: isFatigue ? "Z2" : "Z5",
    safety_flags: isFatigue ? ["MODULATE_TO_Z2"] : [],
    workout_blocks: [],
    training_session: {
      run_segments: [],
      strength_exercises: [],
      mobility_min: isRest ? 20 : 0,
      session_date: CANONICAL_MOCK_DATE_ISO,
      discipline: isRest ? "rest" : isDouble ? "hybrid" : "running",
      session_kind: isRest ? "rest" : "easy_run",
      title: isFatigue ? "Recuperación prioritaria" : "Rodaje aeróbico Z2 estable",
      decision_status: isRest ? "rest" : "maintain_plan",
      safety_flags: isFatigue ? ["MODULATE_TO_Z2"] : [],
      parts: isRest ? ["mobility"] : ["running"],
      duration_min: isRest ? 20 : 40,
    },
    nutrition_snapshot: {
      kcal_today: 2450,
      protein_g: 150,
      carbs_g: 310,
      fat_g: 68,
      pre_workout_cho_g_range: [30, 50],
      planned_intra_cho_g_per_h_range: [0, 0],
      post_workout_cho_g_range: [40, 60],
      post_workout_pro_g: 30,
      reds_floor_triggered: false,
    },
    physiology_snapshot: {
      fitness_score: isFatigue ? 52 : 86,
      hrv_status: isFatigue ? "critical" : "optimal",
      z_score_today: isFatigue ? -1.8 : 0.4,
      rhr_delta_bpm: isFatigue ? 5 : 0,
      sleep_hours_today: isFatigue ? 4.75 : 7.8,
      acwr: isFatigue ? 1.38 : 1.06,
      acwr_status: isFatigue ? "caution" : "optimal",
      monotony_7d: 1.2,
      last_session_rpe: 6,
      post_session_rating: 4,
      history_days: 14,
    },
    citations: [
      {
        chunk_id: "vfc-entrenamiento-guiado-ensayo/colocar-las-sesiones-de-calidad",
        source_title: "Entrenamiento de resistencia guiado por la variabilidad cardíaca diaria",
        section_title: "Colocar las sesiones de calidad cuando la VFC está en rango",
        excerpt:
          "Programar las sesiones intensas cuando la VFC se mantiene en rango (SWC) y rodar suave en Z2 cuando desciende mejora la adaptación y reduce la fatiga.",
        rrf_score: 0.031,
        cosine_similarity: 0.87,
        references: [
          {
            pmid: "26909534",
            citation: "Vesterinen V et al. Med Sci Sports Exerc. 2016;48(7):1347-1354",
            doi: "10.1249/MSS.0000000000000910",
          },
        ],
      },
      {
        chunk_id: "intensidad-polarizada-ensayo/la-base-suave",
        source_title: "Distribución de intensidades en deportes de resistencia",
        section_title: "La base suave",
        excerpt:
          "Mantener una proporción mayoritaria en Z2 y controlar el ACWR evita picos bruscos de fatiga y consolida la base aeróbica.",
        rrf_score: 0.029,
        cosine_similarity: 0.84,
        references: [
          {
            pmid: "24550842",
            citation: "Stöggl T, Sperlich B. Front Physiol. 2014;5:33",
            doi: "10.3389/fphys.2014.00033",
          },
        ],
      },
    ],
    coach_rationale: isFatigue
      ? "Tus señales de recuperación (VHR y sueño) están por debajo del umbral de seguridad; priorizamos recuperación y evitamos intensidad Z4–Z5."
      : "Tus indicadores de recuperación y carga semanal están equilibrados, por lo que conviene mantener la sesión prevista hoy.",
    ai_disclaimer: MOBILE_AI_NOTICE,
    llm_provider: "local_openai_compatible",
    llm_model: "fixture-coach",
    template_keys: [isFatigue ? "veto_critical_hrv_sleep" : "optimal_quality_running"],
    from_fallback: false,
  };
}

function buildFixtureNutritionRecalculation(
  input: RecalculateNutritionInput,
): ApiNutritionRecalculation {
  const baseProfile = createScenarioProfile(input.scenarioId);
  const base = baseProfile.nutrition;
  const isRest = input.planVariant === "total_rest";
  const trainingExtra = Math.max(0, base.kcalTarget - base.kcalRest);
  const restCarbs = Math.max(120, Math.round(base.carbsG - trainingExtra / 4));

  return {
    as_of: CANONICAL_MOCK_DATE_ISO,
    plan_variant: input.planVariant,
    nutrition: {
      bmr_kcal: Math.round(base.kcalRest * 0.72),
      kcal_base: base.kcalRest,
      kcal_base_goal: base.kcalRest,
      weekly_bank_adj_kcal: 0,
      kcal_reds_floor: Math.round(base.kcalRest * 0.85),
      kcal_today: isRest ? base.kcalRest : base.kcalTarget,
      reds_floor_triggered: false,
      protein_g: base.proteinG,
      carbs_g: isRest ? restCarbs : base.carbsG,
      fat_g: base.fatG,
      pre_workout_cho_g_range: isRest ? [0, 0] : [35, 55],
      planned_intra_cho_g_per_h_range: [0, 0],
      requires_glucose_fructose_mix: false,
      post_workout_cho_g_range: isRest ? [0, 0] : [40, 60],
      post_workout_pro_g: isRest ? 0 : 30,
      delivery_mode: "pre_session_plan_only",
    },
  };
}

export const mockDataSource: PhoneDataSource = {
  getTodayIso(): string {
    return CANONICAL_MOCK_DATE_ISO;
  },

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

  async getPrescription(input: GetPrescriptionInput): Promise<CoachPrescription> {
    return mapApiPrescriptionToView(buildFixtureApiPrescription(input), input.userId);
  },

  async getDashboard(scenarioId: DemoScenarioId): Promise<DashboardViewModel> {
    return mapApiDashboardToView(structuredClone(DEMO_DASHBOARD_FIXTURES[scenarioId]), scenarioId);
  },

  async recalculateNutrition(
    input: RecalculateNutritionInput,
  ): Promise<RecalculatedNutritionResult> {
    return mapApiNutritionRecalculationToView(
      buildFixtureNutritionRecalculation(input),
      input.currentNutrition,
    );
  },
};
