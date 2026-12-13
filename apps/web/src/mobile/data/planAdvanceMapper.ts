import type {
  AcwrStatus,
  AdvanceNextWeek,
  AdvanceOutlineWeek,
  AdvanceReason,
  Goal as ApiGoal,
  PlanAdvance as ApiPlanAdvance,
  PlanAdvanceRequest,
  WeekKind,
} from "../../api/client";
import {
  addDaysIso,
  formatShortDayLabel,
  formatWeekDateRange,
  parseIsoDateParts,
} from "../onboarding/dateUtils";
import {
  type DayPlanItem,
  GOAL_LABELS,
  type ScenarioId,
  type ScenarioProfile,
  type TrainingGoal,
  type WeekdayKey,
  type WeeklyAdvanceContext,
  type WeeklyAdvanceReasonChip,
  type WeeklyAdvanceReasonTone,
  type WeeklyAdvanceResult,
  type WeeklyAdvanceSummary,
  type WeekOutline,
  type WeekPhase,
} from "../types";
import { buildPlanBlockSummary, enrichFourWeekOutline } from "./planBlocks";

const GOAL_TO_API: Record<TrainingGoal, ApiGoal> = {
  "5k": "5k",
  "10k": "10k",
  half: "half",
  marathon: "marathon",
  hyrox: "hyrox",
  fitness: "general_fitness",
};

const WEEKDAY_FROM_UTC_DAY: readonly WeekdayKey[] = ["D", "L", "M", "X", "J", "V", "S"];

const MAX_WEEKLY_LOAD_HISTORY = 12;
const MAX_SESSIONS_PER_WEEK = 14;
const BUILD_FACTORS = [1.0, 1.05, 1.1] as const;

export const ADVANCE_REASON_META: Record<
  AdvanceReason,
  { label: string; tone: WeeklyAdvanceReasonTone }
> = {
  deload_after_load_weeks: {
    label: "Descarga tras 3 semanas de carga",
    tone: "info",
  },
  taper_keeps_intensity: {
    label: "Puesta a punto · Mantiene intensidad",
    tone: "taper",
  },
  acwr_caution: {
    label: "ACWR en precaución · Carga contenida",
    tone: "caution",
  },
  acwr_spike: {
    label: "ACWR en pico · Volumen reducido",
    tone: "caution",
  },
  level_cap: {
    label: "Tope semanal según tu nivel",
    tone: "neutral",
  },
  growth_cap: {
    label: "Tope de crecimiento (+10 %)",
    tone: "neutral",
  },
  unfulfilled_week: {
    label: "Semana sin cumplir · Sin subida de carga",
    tone: "caution",
  },
  short_history: {
    label: "Poco historial · Sin inventar línea base",
    tone: "info",
  },
};

/**
 * Typed up-to-12-week systemic load fixtures (AU, oldest first) per demo scenario.
 * Kept in the web demo layer so the demo DB seed does not need extending (ADR-011).
 */
export const SCENARIO_WEEKLY_LOAD_AU: Record<ScenarioId, readonly number[]> = {
  hybrid_optimal: [285, 300, 315, 225, 310, 325, 340, 355],
  fatigue_veto: [230, 240, 250, 185, 260, 290, 330, 390],
  moderate_change: [310, 320, 335, 245, 330, 345, 360, 375],
  missed_session: [210, 225, 235, 175, 240, 245],
  onboarding: [],
};

export const SCENARIO_ACWR_STATUS: Record<ScenarioId, AcwrStatus> = {
  hybrid_optimal: "optimal",
  fatigue_veto: "caution",
  moderate_change: "optimal",
  missed_session: "optimal",
  onboarding: "cold_start",
};

export function mapAdvanceReasonToChip(reason: AdvanceReason): WeeklyAdvanceReasonChip {
  const meta = ADVANCE_REASON_META[reason];
  return {
    code: reason,
    label: meta.label,
    tone: meta.tone,
  };
}

export function buildCanonicalUpcomingOutline(firstNextWeekStartIso: string): AdvanceOutlineWeek[] {
  return [
    { start: firstNextWeekStartIso, kind: "build", volume_factor: 1.05 },
    { start: addDaysIso(firstNextWeekStartIso, 7), kind: "build", volume_factor: 1.1 },
    { start: addDaysIso(firstNextWeekStartIso, 14), kind: "deload", volume_factor: 0.7 },
    { start: addDaysIso(firstNextWeekStartIso, 21), kind: "build", volume_factor: 1.0 },
  ];
}

export function buildRollingLookaheadWeek(
  outlineWeeks: readonly AdvanceOutlineWeek[],
  raceDateIso: string | null,
): AdvanceOutlineWeek | null {
  const last = outlineWeeks[outlineWeeks.length - 1];
  if (!last) return null;
  const nextStart = addDaysIso(last.start, 7);
  if (raceDateIso && nextStart > raceDateIso) {
    return null;
  }

  let buildStreak = 0;
  for (const week of outlineWeeks) {
    buildStreak = week.kind === "build" ? buildStreak + 1 : 0;
  }
  if (buildStreak >= 3) {
    return { start: nextStart, kind: "deload", volume_factor: 0.7 };
  }
  return {
    start: nextStart,
    kind: "build",
    volume_factor: BUILD_FACTORS[buildStreak] ?? 1.0,
  };
}

export function createScenarioWeeklyAdvanceContext(
  scenarioId: ScenarioId,
  options?: {
    currentWeekStartIso?: string;
    currentWeekKind?: WeekKind;
    currentWeekVolumeFactor?: number;
    consecutiveBuildWeeks?: number;
  },
): WeeklyAdvanceContext {
  const currentWeekStartIso = options?.currentWeekStartIso ?? "2026-11-30";
  const currentWeekKind = options?.currentWeekKind ?? "build";
  const currentWeekVolumeFactor =
    options?.currentWeekVolumeFactor ?? (scenarioId === "onboarding" ? 0.85 : 1.0);
  const consecutiveBuildWeeks =
    options?.consecutiveBuildWeeks ?? (scenarioId === "fatigue_veto" ? 2 : 1);

  return {
    acwrStatus: SCENARIO_ACWR_STATUS[scenarioId],
    currentWeekStartIso,
    currentWeekKind,
    currentWeekVolumeFactor,
    consecutiveBuildWeeks,
    upcomingOutline: buildCanonicalUpcomingOutline(addDaysIso(currentWeekStartIso, 7)),
    weeklyLoadAu: [...SCENARIO_WEEKLY_LOAD_AU[scenarioId]],
  };
}

export function countFinishedWeekSessions(week1Days: readonly DayPlanItem[]): {
  sessionsPlanned: number;
  sessionsDone: number;
} {
  let sessionsPlanned = 0;
  let sessionsDone = 0;
  for (const day of week1Days) {
    if (day.sessionType === "rest") continue;
    sessionsPlanned += 1;
    if (day.status === "completed") {
      sessionsDone += 1;
    }
  }
  return {
    sessionsPlanned: Math.min(MAX_SESSIONS_PER_WEEK, sessionsPlanned),
    sessionsDone: Math.min(MAX_SESSIONS_PER_WEEK, sessionsDone),
  };
}

export function resolveWeeklyAdvanceContext(profile: ScenarioProfile): WeeklyAdvanceContext {
  if (profile.weeklyAdvanceContext) {
    return profile.weeklyAdvanceContext;
  }
  return createScenarioWeeklyAdvanceContext(profile.id);
}

export function buildPlanAdvanceRequest(
  profile: ScenarioProfile,
  override?: Partial<PlanAdvanceRequest>,
): PlanAdvanceRequest {
  const ctx = resolveWeeklyAdvanceContext(profile);
  const { sessionsPlanned, sessionsDone } = countFinishedWeekSessions(profile.week1Days);
  const apiGoal = override?.goal ?? GOAL_TO_API[profile.goal];
  const resolvedRaceDate =
    apiGoal === "general_fitness"
      ? null
      : override?.race_date !== undefined
        ? override.race_date
        : profile.raceDate;

  const baseOutline = override?.outline ?? ctx.upcomingOutline.slice(0, 4);
  const weeklyLoads = (override?.weekly_load_au ?? ctx.weeklyLoadAu).slice(
    -MAX_WEEKLY_LOAD_HISTORY,
  );

  return {
    goal: apiGoal,
    race_date: resolvedRaceDate,
    runner_level: override?.runner_level ?? profile.runnerLevel,
    acwr_status: override?.acwr_status ?? ctx.acwrStatus,
    finished: override?.finished ?? {
      kind: ctx.currentWeekKind,
      volume_factor: ctx.currentWeekVolumeFactor,
      sessions_planned: sessionsPlanned,
      sessions_done: sessionsDone,
      consecutive_build_weeks: ctx.consecutiveBuildWeeks,
    },
    outline: baseOutline,
    weekly_load_au: weeklyLoads,
  };
}

function getWeekdayKeyFromIso(isoDate: string): WeekdayKey {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return "L";
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  return WEEKDAY_FROM_UTC_DAY[date.getUTCDay()] ?? "L";
}

function scaleRunMinutes(baseMinutes: number, volumeFactor: number): number {
  const scaled = Math.round((baseMinutes * volumeFactor) / 5) * 5;
  return Math.max(20, Math.min(150, scaled));
}

function buildDetailedWeekDays(nextWeek: AdvanceNextWeek, profile: ScenarioProfile): DayPlanItem[] {
  const available = new Set<WeekdayKey>(profile.availableDays);
  const goalLabel = GOAL_LABELS[profile.goal];
  const factor = nextWeek.volume_factor;
  const isBeginner = profile.runnerLevel === "beginner";
  const isStrengthFocus = profile.focus === "muscle";
  const isHybrid = profile.focus === "hybrid" && profile.hasGymAccess;
  const routines = profile.savedRoutines;
  let gymCount = 0;
  let qualityAssigned = false;

  const baseEasyMin =
    profile.weeklyVolume === "0_10" ? 30 : profile.weeklyVolume === "10_25" ? 35 : 42;
  const baseQualityMin =
    profile.weeklyVolume === "0_10" ? 30 : profile.weeklyVolume === "10_25" ? 38 : 44;
  const baseLongMin =
    profile.weeklyVolume === "0_10"
      ? 45
      : profile.weeklyVolume === "10_25"
        ? 55
        : profile.weeklyVolume === "25_40"
          ? 70
          : 85;

  return Array.from({ length: 7 }, (_, index): DayPlanItem => {
    const dayIso = addDaysIso(nextWeek.start, index);
    const parts = parseIsoDateParts(dayIso);
    const dayNumber = parts?.day ?? index + 1;
    const dayKey = getWeekdayKeyFromIso(dayIso);
    const dateLabel = formatShortDayLabel(dayIso);
    const isToday = index === 0;

    if (!available.has(dayKey)) {
      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: isToday ? "today" : "rest",
        sessionType: "rest",
        title: "Descanso programado",
        subtitle:
          nextWeek.kind === "taper"
            ? "Recuperación y frescura precompetición"
            : "Recuperación según tu disponibilidad",
        durationMin: 0,
      };
    }

    // Long run day (run / hybrid / health)
    if (!isStrengthFocus && dayKey === profile.longRunDay) {
      const longMin = scaleRunMinutes(baseLongMin, factor);
      const title =
        nextWeek.kind === "taper"
          ? `Tirada controlada Z2 · ${longMin} min`
          : nextWeek.kind === "deload"
            ? `Tirada aeróbica de descarga Z2 · ${longMin} min`
            : `Tirada larga Z2 · ${longMin} min`;
      const subtitle =
        nextWeek.kind === "taper"
          ? `Volumen reducido (${Math.round(factor * 100)} %) para llegar fresco · ${goalLabel}`
          : nextWeek.kind === "deload"
            ? `Semana de descarga (${Math.round(factor * 100)} % volumen)`
            : `Sesión clave semanal · ${goalLabel}`;
      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: isToday ? "today" : "planned",
        sessionType: "run",
        title,
        subtitle,
        durationMin: longMin,
      };
    }

    // Strength-only day for muscle focus or alternating gym days in hybrid
    const shouldScheduleGymOnly =
      profile.hasGymAccess &&
      routines.length > 0 &&
      (isStrengthFocus || (isHybrid && gymCount < 2 && index % 2 === 1));

    if (shouldScheduleGymOnly) {
      const routine = routines[gymCount % routines.length];
      gymCount += 1;
      const routineName = routine?.name ?? "Fuerza en gimnasio";
      const durationMin = routine?.durationMin ?? 45;
      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: isToday ? "today" : "planned",
        sessionType: "strength",
        title: routineName,
        subtitle:
          nextWeek.kind === "taper"
            ? "Rutina fija del bloque · Volumen moderado para preservar frescura"
            : "Rutina fija del bloque en gimnasio",
        durationMin,
      };
    }

    // Quality run once per week (mid-week) — keeps intensity during taper/deload when keep_intensity is true
    if (!qualityAssigned && !isStrengthFocus && index >= 2 && index <= 4) {
      qualityAssigned = true;
      const qualityMin = scaleRunMinutes(baseQualityMin, factor);
      if (nextWeek.kind === "taper" && nextWeek.keep_intensity) {
        return {
          dayKey,
          dayNumber,
          dateLabel,
          status: isToday ? "today" : "planned",
          sessionType: "run",
          title: isBeginner
            ? `Activación controlada Z3 · ${qualityMin} min`
            : `Calidad breve a ritmo objetivo · ${qualityMin} min`,
          subtitle: `Puesta a punto · Volumen ${Math.round(factor * 100)} %, intensidad mantenida`,
          durationMin: qualityMin,
        };
      }
      if (nextWeek.kind === "deload") {
        return {
          dayKey,
          dayNumber,
          dateLabel,
          status: isToday ? "today" : "planned",
          sessionType: "run",
          title: nextWeek.keep_intensity
            ? `Estímulo breve Z3 · ${qualityMin} min`
            : `Rodaje regenerativo Z2 · ${qualityMin} min`,
          subtitle: nextWeek.keep_intensity
            ? `Descarga (${Math.round(factor * 100)} % volumen) manteniendo chispa`
            : `Descarga aeróbica controlada (${Math.round(factor * 100)} % volumen)`,
          durationMin: qualityMin,
        };
      }
      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: isToday ? "today" : "planned",
        sessionType: "run",
        title: isBeginner
          ? `Calidad suave Z3 · ${qualityMin} min`
          : `Sesión de calidad Z4 · ${qualityMin} min`,
        subtitle: isBeginner
          ? `Ritmo controlado suave · Factor ${Math.round(factor * 100)} %`
          : `Estímulo controlado · ${goalLabel} · Factor ${Math.round(factor * 100)} %`,
        durationMin: qualityMin,
      };
    }

    // Default aerobic easy run
    const easyMin = scaleRunMinutes(baseEasyMin, factor);
    const title =
      nextWeek.kind === "deload"
        ? `Rodaje regenerativo Z2 · ${easyMin} min`
        : `Rodaje suave Z2 · ${easyMin} min`;
    const subtitle =
      nextWeek.kind === "taper"
        ? `Puesta a punto · Volumen ${Math.round(factor * 100)} %`
        : `Base aeróbica · ${goalLabel} · Factor ${Math.round(factor * 100)} %`;

    return {
      dayKey,
      dayNumber,
      dateLabel,
      status: isToday ? "today" : "planned",
      sessionType: "run",
      title,
      subtitle,
      durationMin: easyMin,
    };
  });
}

function mapKindToWeekPhase(
  kind: WeekKind,
  volumeFactor: number,
  isDetailed: boolean,
): { phase: WeekPhase; phaseLabel: string; isTaperWeek: boolean } {
  if (kind === "taper") {
    return { phase: "taper", phaseLabel: "Taper", isTaperWeek: true };
  }
  if (kind === "deload") {
    return { phase: "deload", phaseLabel: "Descarga", isTaperWeek: false };
  }
  if (isDetailed) {
    return { phase: "detailed", phaseLabel: "Detallada", isTaperWeek: false };
  }
  if (volumeFactor > 1.04) {
    return { phase: "load_plus", phaseLabel: "Carga +", isTaperWeek: false };
  }
  return { phase: "load", phaseLabel: "Carga", isTaperWeek: false };
}

function buildNextWeekFocusLabel(nextWeek: AdvanceNextWeek, goalLabel: string): string {
  const pct = Math.round(nextWeek.volume_factor * 100);
  if (nextWeek.kind === "taper") {
    return nextWeek.keep_intensity
      ? `Puesta a punto · Volumen ${pct} % · Intensidad mantenida`
      : `Puesta a punto · Volumen ${pct} % · ${goalLabel}`;
  }
  if (nextWeek.kind === "deload") {
    return nextWeek.keep_intensity
      ? `Descarga · Volumen ${pct} % · Intensidad mantenida`
      : `Descarga · Volumen ${pct} % · Revisión del bloque`;
  }
  return `Carga semanal · Volumen ${pct} % · ${goalLabel}`;
}

function buildOutlineWeekFocusLabel(week: AdvanceOutlineWeek, goalLabel: string): string {
  const pct = Math.round(week.volume_factor * 100);
  if (week.kind === "taper") {
    return `Puesta a punto · Volumen ${pct} % · ${goalLabel}`;
  }
  if (week.kind === "deload") {
    return `Descarga (${pct} % volumen) · Revisión del bloque`;
  }
  return `Carga progresiva · Volumen ${pct} % · ${goalLabel}`;
}

function buildSlidFourWeekOutline(apiAdvance: ApiPlanAdvance, goalLabel: string): WeekOutline[] {
  const { next_week: nextWeek, outline, history_weeks_used: historyWeeksUsed } = apiAdvance;
  const nextPct = Math.round(nextWeek.volume_factor * 100);
  const nextPhase = mapKindToWeekPhase(nextWeek.kind, nextWeek.volume_factor, true);
  const historyNote =
    historyWeeksUsed > 0 ? `Historial usado: ${historyWeeksUsed} sem` : "Sin historial previo";

  const week1: WeekOutline = {
    weekNumber: 1,
    dateRange: formatWeekDateRange(nextWeek.start),
    focusLabel: buildNextWeekFocusLabel(nextWeek, goalLabel),
    summary: `7 días detallados activos · Volumen ${nextPct} % · ${historyNote}`,
    isDetailed: true,
    chipTitle: "Sem 1 · 7 d",
    phase: nextPhase.phase,
    phaseLabel: nextPhase.phaseLabel,
    isTaperWeek: nextPhase.isTaperWeek,
  };

  const upcomingRows: WeekOutline[] = outline.slice(0, 3).map((week, idx) => {
    const weekNumber = (idx + 2) as 2 | 3 | 4;
    const phaseInfo = mapKindToWeekPhase(week.kind, week.volume_factor, false);
    const pct = Math.round(week.volume_factor * 100);
    return {
      weekNumber,
      dateRange: formatWeekDateRange(week.start),
      focusLabel: buildOutlineWeekFocusLabel(week, goalLabel),
      summary: `Solo esquema general · Volumen ${pct} % · Se detallará al avanzar`,
      isDetailed: false,
      chipTitle: `Sem ${weekNumber}`,
      phase: phaseInfo.phase,
      phaseLabel: phaseInfo.phaseLabel,
      isTaperWeek: phaseInfo.isTaperWeek,
    };
  });

  return enrichFourWeekOutline([week1, ...upcomingRows]);
}

function resolveNextBlockNumber(
  profile: ScenarioProfile,
  finishedKind: WeekKind,
  nextKind: WeekKind,
): number {
  const { currentBlock, totalBlocks, taper } = profile.planBlocks;
  if (nextKind === "taper" && taper) {
    return taper.blockNumber;
  }
  if (finishedKind === "deload" && nextKind === "build") {
    return Math.min(totalBlocks, currentBlock + 1);
  }
  return currentBlock;
}

export function mapApiPlanAdvanceToView(
  apiAdvance: ApiPlanAdvance,
  profile: ScenarioProfile,
  request: PlanAdvanceRequest,
): WeeklyAdvanceResult {
  const goalLabel = GOAL_LABELS[profile.goal];
  const week1Days = buildDetailedWeekDays(apiAdvance.next_week, profile);
  const fourWeekOutline = buildSlidFourWeekOutline(apiAdvance, goalLabel);

  const nextBlockNumber = resolveNextBlockNumber(
    profile,
    request.finished.kind,
    apiAdvance.next_week.kind,
  );
  const planBlocks = buildPlanBlockSummary({
    goal: profile.goal,
    raceDate: profile.raceDate,
    currentBlock: nextBlockNumber,
    totalBlocks: profile.planBlocks.totalBlocks,
  });

  const nextConsecutiveBuilds =
    apiAdvance.next_week.kind === "build" ? request.finished.consecutive_build_weeks + 1 : 0;

  const weeklyAdvanceContext: WeeklyAdvanceContext = {
    acwrStatus: request.acwr_status,
    currentWeekStartIso: apiAdvance.next_week.start,
    currentWeekKind: apiAdvance.next_week.kind,
    currentWeekVolumeFactor: apiAdvance.next_week.volume_factor,
    consecutiveBuildWeeks: nextConsecutiveBuilds,
    upcomingOutline: [...apiAdvance.outline],
    weeklyLoadAu: [...request.weekly_load_au],
  };

  const summary: WeeklyAdvanceSummary = {
    weekStartIso: apiAdvance.next_week.start,
    dateRange: formatWeekDateRange(apiAdvance.next_week.start),
    kind: apiAdvance.next_week.kind,
    volumeFactor: apiAdvance.next_week.volume_factor,
    keepIntensity: apiAdvance.next_week.keep_intensity,
    reasons: apiAdvance.next_week.reasons.map(mapAdvanceReasonToChip),
    historyWeeksUsed: apiAdvance.history_weeks_used,
    finishedSessionsDone: request.finished.sessions_done,
    finishedSessionsPlanned: request.finished.sessions_planned,
    canAdvanceAgain: apiAdvance.outline.length > 0,
  };

  return {
    week1Days,
    fourWeekOutline,
    planBlocks,
    weeklyAdvanceContext,
    summary,
  };
}
