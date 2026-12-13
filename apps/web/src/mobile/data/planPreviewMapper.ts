import type {
  AdvanceOutlineWeek,
  Goal as ApiGoal,
  GymRoutine as ApiGymRoutine,
  PlanPreview as ApiPlanPreview,
  Weekday as ApiWeekday,
  PlanPreviewRequest,
  PlanWeekFocus,
  PreviewDay,
  PreviewWeek,
  WeekKind,
} from "../../api/client";
import {
  calculateWeeksUntilRace,
  formatShortDayLabel,
  formatShortRaceDate,
  formatWeekDateRange,
  parseIsoDateParts,
} from "../onboarding/dateUtils";
import { DEFAULT_STARTER_ROUTINES } from "../scenarios";
import {
  type DailyBriefingState,
  type DayPlanItem,
  GOAL_LABELS,
  type GymRoutine,
  type OnboardingPayload,
  type PlanPreview,
  type SessionType,
  type TrainingGoal,
  WEEKDAY_NAMES,
  type WeekdayKey,
  type WeeklyAdvanceContext,
  type WeekOutline,
  type WeekPhase,
} from "../types";
import { buildRollingLookaheadWeek } from "./planAdvanceMapper";
import { buildPlanBlockSummary, enrichFourWeekOutline } from "./planBlocks";

const WEEKDAY_TO_API: Record<WeekdayKey, ApiWeekday> = {
  L: "monday",
  M: "tuesday",
  X: "wednesday",
  J: "thursday",
  V: "friday",
  S: "saturday",
  D: "sunday",
};

const WEEKDAY_FROM_API: Record<ApiWeekday, WeekdayKey> = {
  monday: "L",
  tuesday: "M",
  wednesday: "X",
  thursday: "J",
  friday: "V",
  saturday: "S",
  sunday: "D",
};

const GOAL_TO_API: Record<TrainingGoal, ApiGoal> = {
  "5k": "5k",
  "10k": "10k",
  half: "half",
  marathon: "marathon",
  hyrox: "hyrox",
  fitness: "general_fitness",
};

const GOAL_FROM_API: Record<ApiGoal, TrainingGoal> = {
  "5k": "5k",
  "10k": "10k",
  half: "half",
  marathon: "marathon",
  hyrox: "hyrox",
  general_fitness: "fitness",
};

const GYM_ROUTINE_LABELS: Record<ApiGymRoutine, string> = {
  full_body_a: "Cuerpo completo A",
  full_body_b: "Cuerpo completo B",
  upper: "Tren Superior A",
  lower: "Tren Inferior A",
};

const FULL_BODY_A_ROUTINE: GymRoutine = {
  id: "routine-full-body-a",
  name: "Cuerpo completo A",
  isCustom: false,
  muscleGroups: ["quads", "chest", "back", "core"],
  durationMin: 45,
  totalSets: 14,
  exercises: [
    {
      id: "ex-fb-a-squat",
      name: "Sentadilla copa con mancuerna",
      muscleGroup: "quads",
      equipment: "dumbbell",
      sets: 4,
      reps: "8–10",
      restSec: 120,
    },
    {
      id: "ex-fb-a-press",
      name: "Press de banca con mancuernas",
      muscleGroup: "chest",
      equipment: "dumbbell",
      sets: 4,
      reps: "8–10",
      restSec: 90,
    },
    {
      id: "ex-fb-a-row",
      name: "Remo en polea sentado",
      muscleGroup: "back",
      equipment: "cable",
      sets: 4,
      reps: "10",
      restSec: 90,
    },
    {
      id: "ex-fb-a-plank",
      name: "Plancha frontal controlada",
      muscleGroup: "core",
      equipment: "bodyweight",
      sets: 2,
      reps: "45 s",
      restSec: 60,
    },
  ],
};

const FULL_BODY_B_ROUTINE: GymRoutine = {
  id: "routine-full-body-b",
  name: "Cuerpo completo B",
  isCustom: false,
  muscleGroups: ["hamstrings", "glutes", "shoulders", "back", "core"],
  durationMin: 45,
  totalSets: 14,
  exercises: [
    {
      id: "ex-fb-b-rdl",
      name: "Peso muerto rumano con mancuernas",
      muscleGroup: "hamstrings",
      equipment: "dumbbell",
      sets: 4,
      reps: "8–10",
      restSec: 120,
    },
    {
      id: "ex-fb-b-ohp",
      name: "Press militar con mancuernas",
      muscleGroup: "shoulders",
      equipment: "dumbbell",
      sets: 4,
      reps: "8–10",
      restSec: 90,
    },
    {
      id: "ex-fb-b-pulldown",
      name: "Jalón al pecho en polea",
      muscleGroup: "back",
      equipment: "cable",
      sets: 4,
      reps: "10–12",
      restSec: 90,
    },
    {
      id: "ex-fb-b-lunge",
      name: "Zancada atrás alterna",
      muscleGroup: "glutes",
      equipment: "dumbbell",
      sets: 2,
      reps: "10 por pierna",
      restSec: 75,
    },
  ],
};

function mapGymRoutineTemplate(code: ApiGymRoutine): GymRoutine {
  const upper = DEFAULT_STARTER_ROUTINES[0] ?? FULL_BODY_A_ROUTINE;
  const lower = DEFAULT_STARTER_ROUTINES[1] ?? FULL_BODY_B_ROUTINE;
  switch (code) {
    case "full_body_a":
      return structuredClone(FULL_BODY_A_ROUTINE);
    case "full_body_b":
      return structuredClone(FULL_BODY_B_ROUTINE);
    case "upper":
      return structuredClone(upper);
    case "lower":
      return structuredClone(lower);
  }
}

export function mapOnboardingPayloadToRequest(
  payload: OnboardingPayload,
  todayIso: string,
): PlanPreviewRequest {
  const isRaceFocus = payload.focus === "run" || payload.focus === "hybrid";
  const apiGoal: ApiGoal = isRaceFocus ? GOAL_TO_API[payload.goal] : "general_fitness";
  const uniqueDays = Array.from(new Set(payload.availableDays));
  const availableDays: ApiWeekday[] = uniqueDays.map((day) => WEEKDAY_TO_API[day]);

  const resolvedLongRunDay: ApiWeekday | null = isRaceFocus
    ? uniqueDays.includes(payload.longRunDay)
      ? WEEKDAY_TO_API[payload.longRunDay]
      : (availableDays[availableDays.length - 1] ?? null)
    : null;

  return {
    today: todayIso,
    focus: payload.focus,
    goal: apiGoal,
    race_date: isRaceFocus && apiGoal !== "general_fitness" ? payload.raceDate : null,
    available_days: availableDays,
    long_run_day: resolvedLongRunDay,
    gym: payload.hasGymAccess,
    runner_level: payload.runnerLevel,
    weekly_volume: payload.weeklyVolume,
    safety_flags: [],
  };
}

function mapDaySessionType(day: PreviewDay): SessionType {
  switch (day.kind) {
    case "rest":
      return "rest";
    case "strength":
      return "strength";
    case "easy_run":
    case "quality_run":
    case "long_run":
      return "run";
  }
}

function mapDayTitle(day: PreviewDay): string {
  const minutes = Math.round(day.run_minutes);
  const zoneSuffix = day.zone ? ` ${day.zone}` : "";
  const durationSuffix = minutes > 0 ? ` · ${minutes} min` : "";

  switch (day.kind) {
    case "rest":
      return day.safety_adjusted ? "Descanso protector" : "Descanso programado";
    case "easy_run":
      return `Rodaje suave${zoneSuffix}${durationSuffix}`;
    case "quality_run":
      return day.zone === "Z3"
        ? `Calidad suave${zoneSuffix}${durationSuffix}`
        : `Sesión de calidad${zoneSuffix}${durationSuffix}`;
    case "long_run":
      return `Tirada larga${zoneSuffix}${durationSuffix}`;
    case "strength": {
      const routineLabel = day.routine ? GYM_ROUTINE_LABELS[day.routine] : "Fuerza en gimnasio";
      return `${routineLabel} · 45 min`;
    }
  }
}

function mapDaySubtitle(day: PreviewDay, isToday: boolean, goalLabel: string): string {
  if (isToday) {
    if (day.safety_adjusted) {
      return "Día 1 · Ajustado por seguridad";
    }
    if (day.kind === "rest") {
      return "Día 1 · Descanso según tu disponibilidad";
    }
    return "Día 1 · Hecho con tus respuestas · Se ajustará con tus datos.";
  }

  switch (day.kind) {
    case "rest":
      return "Descanso y recuperación programada";
    case "easy_run":
      return `Base aeróbica · ${goalLabel}`;
    case "quality_run":
      return day.zone === "Z3"
        ? "Ritmo controlado suave · Sin series"
        : `Estímulo controlado · ${goalLabel}`;
    case "long_run":
      return "Sesión clave semanal de resistencia";
    case "strength":
      return "Rutina fija del bloque en gimnasio";
  }
}

function mapPreviewDay(day: PreviewDay, index: number, goalLabel: string): DayPlanItem {
  const isToday = index === 0;
  const parts = parseIsoDateParts(day.day);
  const dayNumber = parts?.day ?? index + 1;
  const sessionType = mapDaySessionType(day);
  const durationMin =
    day.kind === "rest" ? 0 : day.kind === "strength" ? 45 : Math.round(day.run_minutes);

  return {
    dayKey: WEEKDAY_FROM_API[day.weekday],
    dayNumber,
    dateLabel: formatShortDayLabel(day.day),
    status: isToday ? "today" : day.kind === "rest" ? "rest" : "planned",
    sessionType,
    title: mapDayTitle(day),
    subtitle: mapDaySubtitle(day, isToday, goalLabel),
    durationMin,
    adjustedBySafety: day.safety_adjusted || undefined,
  };
}

function mapWeekPhase(
  focus: PlanWeekFocus,
  weekIndex: number,
  volumeFactor: number,
): { phase: WeekPhase; phaseLabel: string; isTaperWeek: boolean } {
  if (focus === "taper") {
    return { phase: "taper", phaseLabel: "Taper", isTaperWeek: true };
  }
  if (focus === "deload") {
    return { phase: "deload", phaseLabel: "Descarga", isTaperWeek: false };
  }
  if (weekIndex === 0) {
    return { phase: "detailed", phaseLabel: "Detallada", isTaperWeek: false };
  }
  if (volumeFactor > 1.04) {
    return { phase: "load_plus", phaseLabel: "Carga +", isTaperWeek: false };
  }
  return { phase: "load", phaseLabel: "Carga", isTaperWeek: false };
}

function mapWeekFocusLabel(week: PreviewWeek, goalLabel: string): string {
  switch (week.focus) {
    case "calibration":
      return `Calibración Día 1 · ${goalLabel}`;
    case "build":
      return `Carga progresiva · Bloque ${week.block} · ${goalLabel}`;
    case "deload":
      return `Descarga y revisión del bloque ${week.block}`;
    case "taper":
      return `Puesta a punto · ${goalLabel}`;
  }
}

function mapPreviewWeek(
  week: PreviewWeek,
  goalLabel: string,
  daysPerWeek: number,
  gymTag: string,
): WeekOutline {
  const weekNumber = Math.min(4, Math.max(1, week.index + 1)) as 1 | 2 | 3 | 4;
  const isDetailed = week.index === 0;
  const { phase, phaseLabel, isTaperWeek } = mapWeekPhase(
    week.focus,
    week.index,
    week.volume_factor,
  );
  const volumePct = Math.round(week.volume_factor * 100);
  const daysUnit = daysPerWeek === 1 ? "día" : "días";

  return {
    weekNumber,
    dateRange: formatWeekDateRange(week.start),
    focusLabel: mapWeekFocusLabel(week, goalLabel),
    summary: isDetailed
      ? `${daysPerWeek} ${daysUnit}/sem · Solo los próximos 7 días detallados · ${gymTag}`
      : `Solo esquema general · Volumen ${volumePct} % · Se detallará al avanzar`,
    isDetailed,
    chipTitle: isDetailed ? "Sem 1 · 7 d" : `Sem ${weekNumber}`,
    phase,
    phaseLabel,
    isTaperWeek,
  };
}

function mapPreviewFocusToWeekKind(focus: PlanWeekFocus): WeekKind {
  if (focus === "deload") return "deload";
  if (focus === "taper") return "taper";
  return "build";
}

function buildAdvanceContextFromPreview(apiPreview: ApiPlanPreview): WeeklyAdvanceContext {
  const firstWeek = apiPreview.weeks[0];
  const currentKind = firstWeek ? mapPreviewFocusToWeekKind(firstWeek.focus) : "build";
  const upcomingOutline: AdvanceOutlineWeek[] = apiPreview.weeks.slice(1).map((week) => ({
    start: week.start,
    kind: mapPreviewFocusToWeekKind(week.focus),
    volume_factor: week.volume_factor,
  }));

  if (upcomingOutline.length > 0 && upcomingOutline.length < 4) {
    const extra = buildRollingLookaheadWeek(upcomingOutline, apiPreview.race_date);
    if (extra) {
      upcomingOutline.push(extra);
    }
  }

  return {
    acwrStatus: "cold_start",
    currentWeekStartIso: firstWeek?.start ?? apiPreview.start,
    currentWeekKind: currentKind,
    currentWeekVolumeFactor: firstWeek?.volume_factor ?? 0.85,
    consecutiveBuildWeeks: currentKind === "build" ? 1 : 0,
    upcomingOutline,
    weeklyLoadAu: [],
  };
}

export function mapApiPlanPreviewToView(
  apiPreview: ApiPlanPreview,
  payload: OnboardingPayload,
): PlanPreview {
  const goal = GOAL_FROM_API[apiPreview.goal];
  const goalLabel = GOAL_LABELS[goal];
  const raceDateLabel = formatShortRaceDate(apiPreview.race_date);
  const gymTag = apiPreview.gym_routines.length > 0 ? "Con gimnasio" : "Sin gimnasio";

  const week1Days = apiPreview.days.map((day, index) => mapPreviewDay(day, index, goalLabel));
  const rawOutline = apiPreview.weeks.map((week) =>
    mapPreviewWeek(week, goalLabel, payload.availableDays.length, gymTag),
  );
  const fourWeekOutline = enrichFourWeekOutline(rawOutline);

  const currentBlock = apiPreview.weeks[0]?.block ?? 1;
  const planBlocks = buildPlanBlockSummary({
    goal,
    raceDate: apiPreview.race_date,
    currentBlock,
    totalBlocks: apiPreview.block_count,
  });

  const savedRoutines = apiPreview.gym_routines.map(mapGymRoutineTemplate);
  const todayItem = week1Days[0];
  const todayTitle = todayItem?.title ?? "Rodaje suave Z2 · 30 min";

  const noticeSentences: string[] = [];
  if (apiPreview.flags.short_notice) {
    noticeSentences.push(
      "Plazo corto hasta la carrera: ninguna semana supera el +10 % de volumen.",
    );
  }
  if (apiPreview.flags.few_days) {
    noticeSentences.push(
      "Pocos días disponibles: priorizamos constancia y sesiones clave sin sobrecargar.",
    );
  }

  const daysUnit = payload.availableDays.length === 1 ? "día" : "días";
  const baseRationale = `Arranque en frío seguro basado en tus respuestas (${payload.availableDays.length} ${daysUnit}/sem, tirada larga ${WEEKDAY_NAMES[payload.longRunDay].toLowerCase()}, ${gymTag.toLowerCase()}). Se ajustará automáticamente cuando lleguen tus primeras noches de sueño y VHR.`;
  const rationale =
    noticeSentences.length > 0 ? `${baseRationale} ${noticeSentences.join(" ")}` : baseRationale;

  const briefing: DailyBriefingState = {
    kind: "cold_start",
    badgeLabel: apiPreview.flags.safety_adjusted_today ? "Ajustado por seguridad" : "Plan inicial",
    headline: `Plan inicial creado para ${goalLabel}`,
    proposedTitle: todayTitle,
    storedPlanTitle: todayTitle,
    rationale,
    hasSafetyVeto: apiPreview.flags.safety_adjusted_today,
    decision: "pending",
    canKeepPlan: !apiPreview.flags.safety_adjusted_today,
    affectedDetail: raceDateLabel
      ? `Fecha objetivo: ${raceDateLabel} (${calculateWeeksUntilRace(apiPreview.race_date ?? apiPreview.start, apiPreview.start)} semanas · ${apiPreview.block_count} ${apiPreview.block_count === 1 ? "bloque" : "bloques"})`
      : "Plan continuo en bloques de 4 semanas sin fecha fija",
  };

  return {
    week1Days,
    fourWeekOutline,
    briefing,
    planBlocks,
    savedRoutines,
    flags: {
      shortNotice: apiPreview.flags.short_notice,
      fewDays: apiPreview.flags.few_days,
      safetyAdjustedToday: apiPreview.flags.safety_adjusted_today,
    },
    weeklyAdvanceContext: buildAdvanceContextFromPreview(apiPreview),
  };
}
