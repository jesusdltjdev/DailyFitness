import { resolveWeekChipData } from "../data";
import { addDaysIso, formatShortDayLabel, parseIsoDateParts } from "../onboarding/dateUtils";
import { ALL_WEEKDAYS, type DayPlanItem, type ScenarioProfile, type WeekdayKey } from "../types";

export type PlanCellVisualState = "run" | "strength" | "hybrid" | "rest";

export interface PlanCalendarCellModel {
  id: string;
  isoDate: string;
  dayKey: WeekdayKey;
  dayNumber: number;
  dateLabel: string;
  visualState: PlanCellVisualState;
  isToday: boolean;
  isDetailed: boolean;
  weekIndex: number;
  weekNumber: number;
  weekPhaseLabel: string;
  weekDateRange: string;
  weekFocusLabel: string;
  weekSummary: string;
  title: string;
  subtitle: string;
  ariaLabel: string;
  sourceDay?: DayPlanItem;
}

export const THIRTY_DAY_PLAN_LENGTH = 30;

const OUTLINE_DISCIPLINE_ARIA: Record<Exclude<PlanCellVisualState, "rest">, string> = {
  run: "running en esquema",
  strength: "fuerza en esquema",
  hybrid: "sesión doble en esquema",
};

/**
 * Maps a planned day into its calendar visual state.
 * Missed days keep their status in state for CU-05/CU-08/CU-10 logic,
 * but render with the same neutral rest/blank visual language as a rest day (no X or alert dot).
 */
export function resolvePlanCellVisualState(day: DayPlanItem): PlanCellVisualState {
  if (day.status === "missed" || day.status === "rest" || day.sessionType === "rest") {
    return "rest";
  }
  return day.sessionType;
}

export function resolveTodayDayKey(week1Days: readonly DayPlanItem[]): WeekdayKey {
  const todayDay =
    week1Days.find((day) => day.status === "today" || day.status === "reallocated") ??
    week1Days[4] ??
    week1Days[0];
  return todayDay?.dayKey ?? "V";
}

function buildWeek1StartIso(profile: ScenarioProfile): string {
  return profile.weeklyAdvanceContext?.currentWeekStartIso ?? "2026-11-30";
}

function resolveOutlineVisualState(
  profile: ScenarioProfile,
  dayKey: WeekdayKey,
): PlanCellVisualState {
  if (!profile.availableDays.includes(dayKey)) {
    return "rest";
  }

  const week1Match = profile.week1Days.find((day) => day.dayKey === dayKey);
  if (week1Match && week1Match.sessionType !== "rest") {
    return week1Match.sessionType;
  }

  if (profile.focus === "muscle") {
    return "strength";
  }
  if (profile.focus === "health") {
    return profile.hasGymAccess ? "strength" : "run";
  }
  if (dayKey === profile.longRunDay) {
    return "run";
  }
  if (profile.focus === "hybrid" && profile.hasGymAccess) {
    const idx = profile.availableDays.indexOf(dayKey);
    return idx % 2 === 1 ? "strength" : "run";
  }
  return "run";
}

function buildWeek1Cell(
  day: DayPlanItem,
  index: number,
  week1StartIso: string,
  todayDayKey: WeekdayKey,
  profile: ScenarioProfile,
): PlanCalendarCellModel {
  const isoDate = addDaysIso(week1StartIso, index);
  const visualState = resolvePlanCellVisualState(day);
  const isToday = day.dayKey === todayDayKey;
  const week1Outline = profile.fourWeekOutline[0];
  const weekChip = week1Outline ? resolveWeekChipData(week1Outline) : null;
  const isNeutralRest = visualState === "rest";
  const displayTitle = isNeutralRest ? "Descanso" : day.title;
  const displaySubtitle =
    day.status === "missed"
      ? "Sin sesión registrada · Día libre en la vista del plan"
      : day.subtitle;
  const ariaLabel = isNeutralRest
    ? `${day.dateLabel}, Descanso${isToday ? ", hoy" : ""}`
    : `${day.dateLabel}, ${day.title}${isToday ? ", hoy" : ""}`;

  return {
    id: `w1-${day.dayKey}`,
    isoDate,
    dayKey: day.dayKey,
    dayNumber: day.dayNumber,
    dateLabel: day.dateLabel,
    visualState,
    isToday,
    isDetailed: true,
    weekIndex: 0,
    weekNumber: 1,
    weekPhaseLabel: weekChip?.phaseLabel ?? "Detallada",
    weekDateRange: week1Outline?.dateRange ?? "",
    weekFocusLabel: week1Outline?.focusLabel ?? "Semana 1 · Próximos 7 días",
    weekSummary: week1Outline?.summary ?? "",
    title: displayTitle,
    subtitle: displaySubtitle,
    ariaLabel,
    sourceDay: day,
  };
}

/**
 * Builds the 7 detailed cells for the interactive week-plan bar.
 */
export function buildWeekPlanCells(profile: ScenarioProfile): PlanCalendarCellModel[] {
  const week1StartIso = buildWeek1StartIso(profile);
  const todayDayKey = resolveTodayDayKey(profile.week1Days);
  return profile.week1Days.map((day, index) =>
    buildWeek1Cell(day, index, week1StartIso, todayDayKey, profile),
  );
}

/**
 * Builds the 30-day calendar view using the exact same cell model as the 7-day week plan:
 * - Days 1–7 come directly from Week 1 (`profile.week1Days`).
 * - Days 8–30 follow the 4-week block outline and athlete availability without inventing detailed workouts.
 */
export function buildThirtyDayPlanCells(profile: ScenarioProfile): PlanCalendarCellModel[] {
  const week1StartIso = buildWeek1StartIso(profile);
  const week1Cells = buildWeekPlanCells(profile);
  const cells: PlanCalendarCellModel[] = [...week1Cells];

  for (let offset = week1Cells.length; offset < THIRTY_DAY_PLAN_LENGTH; offset += 1) {
    const isoDate = addDaysIso(week1StartIso, offset);
    const parsed = parseIsoDateParts(isoDate);
    const dayNumber = parsed?.day ?? (offset % 30) + 1;
    const dayKey = ALL_WEEKDAYS[offset % 7] ?? "L";
    const dateLabel = formatShortDayLabel(isoDate);
    const weekIndex = Math.floor(offset / 7);
    const outlineWeek = profile.fourWeekOutline[weekIndex];
    const chip = outlineWeek ? resolveWeekChipData(outlineWeek) : null;
    const visualState = resolveOutlineVisualState(profile, dayKey);
    const weekPhaseLabel = chip?.phaseLabel ?? "Siguiente bloque";
    const weekDateRange = outlineWeek?.dateRange ?? "Bloque siguiente";
    const weekFocusLabel = outlineWeek?.focusLabel ?? "Se detalla al completar el bloque actual";
    const weekSummary = outlineWeek?.summary ?? "Solo esquema general · Ajuste semanal automático";

    const isNeutralRest = visualState === "rest";
    const title = isNeutralRest ? "Descanso" : `Semana ${weekIndex + 1} · ${weekPhaseLabel}`;
    const subtitle = isNeutralRest
      ? "Día sin sesión en esquema"
      : `${weekFocusLabel} · Solo esquema`;
    const ariaLabel = isNeutralRest
      ? `${dateLabel}, Descanso`
      : `${dateLabel}, Semana ${weekIndex + 1} (${weekPhaseLabel}), ${OUTLINE_DISCIPLINE_ARIA[visualState]}`;

    cells.push({
      id: `d${offset + 1}-${isoDate}`,
      isoDate,
      dayKey,
      dayNumber,
      dateLabel,
      visualState,
      isToday: false,
      isDetailed: false,
      weekIndex,
      weekNumber: weekIndex + 1,
      weekPhaseLabel,
      weekDateRange,
      weekFocusLabel,
      weekSummary,
      title,
      subtitle,
      ariaLabel,
    });
  }

  return cells;
}

export interface ThirtyDayWeekRow {
  weekIndex: number;
  weekNumber: number;
  label: string;
  phaseLabel: string;
  dateRange: string;
  isDetailed: boolean;
  isTaper: boolean;
  cells: PlanCalendarCellModel[];
}

export function groupThirtyDayCellsByWeek(
  cells: readonly PlanCalendarCellModel[],
  profile: ScenarioProfile,
): ThirtyDayWeekRow[] {
  const rows: ThirtyDayWeekRow[] = [];

  for (let start = 0; start < cells.length; start += 7) {
    const slice = cells.slice(start, start + 7);
    const weekIndex = Math.floor(start / 7);
    const outlineWeek = profile.fourWeekOutline[weekIndex];
    const chip = outlineWeek ? resolveWeekChipData(outlineWeek) : null;

    rows.push({
      weekIndex,
      weekNumber: weekIndex + 1,
      label:
        weekIndex === 0 ? "Sem 1 · 7 d" : outlineWeek ? `Sem ${outlineWeek.weekNumber}` : "Sem 5",
      phaseLabel: chip?.phaseLabel ?? "Bloque sig.",
      dateRange:
        outlineWeek?.dateRange ??
        `${slice[0]?.dateLabel ?? ""} – ${slice[slice.length - 1]?.dateLabel ?? ""}`,
      isDetailed: weekIndex === 0,
      isTaper: Boolean(chip?.isTaperWeek),
      cells: slice,
    });
  }

  return rows;
}
