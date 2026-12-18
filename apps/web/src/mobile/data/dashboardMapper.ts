import type {
  Dashboard as ApiDashboard,
  DayEntry as ApiDayEntry,
  SafetyFlag as ApiSafetyFlag,
  WorkoutEntry as ApiWorkoutEntry,
} from "../../api/client";
import type { ScenarioId, WeekdayKey } from "../types";
import {
  type AxisDaySlot,
  formatCompactWorkoutDateEs,
  formatDayMonthShortEs,
  formatLongDateEs,
  formatWeekdayDayShortEs,
  lastNDays,
} from "./chartDateAxis";

export {
  type AxisDaySlot,
  columnCenterPct,
  EUROPE_MADRID_TIMEZONE,
  formatCompactWorkoutDateEs,
  formatDayMonthShortEs,
  formatLongDateEs,
  formatWeekdayDayShortEs,
  getWeekdayKeyFromIso,
  lastNDays,
  parseIsoDateUtcNoon,
  shiftIsoDate,
} from "./chartDateAxis";

export type DemoScenarioId = Exclude<ScenarioId, "onboarding">;
export type DemoApiUserId = "demo-optimo" | "demo-fatiga" | "demo-doble" | "demo-inicio";

export const SCENARIO_TO_DEMO_USER_ID: Record<DemoScenarioId, DemoApiUserId> = {
  hybrid_optimal: "demo-optimo",
  fatigue_veto: "demo-fatiga",
  moderate_change: "demo-doble",
  missed_session: "demo-inicio",
};

export function isDemoScenarioId(scenarioId: ScenarioId): scenarioId is DemoScenarioId {
  return scenarioId !== "onboarding";
}

export type FieldSource = "api" | "illustrative";

export interface SourcedValue<T, S extends FieldSource = FieldSource> {
  readonly value: T;
  readonly source: S;
}

export function apiValue<T>(value: T): SourcedValue<T, "api"> {
  return { value, source: "api" };
}

export function illustrativeValue<T>(value: T): SourcedValue<T, "illustrative"> {
  return { value, source: "illustrative" };
}

/** `neutral`: a status this build has no label for (a value added to the API later). */
export type MetricTone = "optimal" | "caution" | "alert" | "neutral";

export interface DashboardConsistencyDay {
  dayKey: WeekdayKey;
  isoDate: string;
  dayNumber: number;
  dateLabel: string;
  status: "completed" | "today" | "planned" | "rest";
  isToday: boolean;
  summary: string;
}

export interface DashboardLatestActivity {
  title: string;
  dateLabel: string;
  metricsSummary: string;
  loadBadge: string;
  discipline: ApiWorkoutEntry["discipline"];
}

export interface DashboardSleepBar {
  day: WeekdayKey;
  isoDate: string;
  shortDateLabel: string;
  hours: number | null;
  metGoal: boolean;
  isToday: boolean;
}

export interface DashboardHrvPoint {
  day: WeekdayKey;
  label: string;
  shortDateLabel: string;
  isoDate: string;
  valueMs: number | null;
  isOutOfRange: boolean;
  isToday: boolean;
}

export interface DashboardRhrPoint {
  day: WeekdayKey;
  label: string;
  shortDateLabel: string;
  isoDate: string;
  bpm: number | null;
  isToday: boolean;
}

export interface DashboardDailyLoadPoint {
  day: WeekdayKey;
  isoDate: string;
  shortDateLabel: string;
  loadAu: number | null;
  isToday: boolean;
}

export interface DashboardWeekBalanceDay {
  day: WeekdayKey;
  isoDate: string;
  shortDateLabel: string;
  balanceKcal: number | null;
  label: string;
  kind: "save" | "reserve" | "target" | "today" | "empty";
  isToday: boolean;
}

export interface DashboardWeekHistory {
  readonly weekStartIso: string;
  readonly rangeLabel: string;
  readonly sessionsPlanned: number;
  readonly sessionsDone: number;
  readonly sessionsMissed: number;
  readonly loadAu: number;
}

export interface DashboardViewModel {
  readonly scenarioId: DemoScenarioId;
  readonly userId: DemoApiUserId;
  readonly displayLabel: SourcedValue<string, "api">;
  readonly asOf: SourcedValue<string, "api">;
  readonly headerDateLong: SourcedValue<string, "api">;
  readonly headerDateShort: SourcedValue<string, "api">;
  readonly headerWeekdayShort: SourcedValue<string, "api">;
  readonly asOfDayShort: SourcedValue<string, "api">;
  /** Finished Monday-Sunday weeks, oldest first (CU-08). */
  readonly weeklyHistory: SourcedValue<readonly DashboardWeekHistory[], "api">;
  readonly fitness: {
    readonly total: SourcedValue<number | null, "api">;
    readonly rest: SourcedValue<number | null, "api">;
    readonly nutrition: SourcedValue<number | null, "api">;
    readonly activity: SourcedValue<number | null, "api">;
    readonly weights: SourcedValue<{ rest: number; nutrition: number; activity: number }, "api">;
    readonly status: SourcedValue<ApiDashboard["fitness"]["status"], "api">;
    readonly statusLabel: SourcedValue<string, "api">;
    readonly tone: SourcedValue<MetricTone, "api">;
  };
  readonly consistency: {
    readonly weekDays: SourcedValue<readonly DashboardConsistencyDay[], "api">;
    readonly completedCount: SourcedValue<number, "api">;
    readonly workouts: SourcedValue<readonly ApiWorkoutEntry[], "api">;
    readonly latestActivity: SourcedValue<DashboardLatestActivity | null, "api">;
    readonly streakWeeks: SourcedValue<number, "illustrative">;
    readonly bestStreakWeeks: SourcedValue<number, "illustrative">;
  };
  readonly sleep: {
    readonly durationHours: SourcedValue<number | null, "api">;
    readonly durationLabel: SourcedValue<string, "api">;
    readonly efficiencyPct: SourcedValue<number | null, "api">;
    readonly efficiencyLabel: SourcedValue<string, "api">;
    readonly avg7dHours: SourcedValue<number | null, "api">;
    readonly avg7dLabel: SourcedValue<string, "api">;
    readonly debt7dHours: SourcedValue<number | null, "api">;
    readonly sevenDayBars: SourcedValue<readonly DashboardSleepBar[], "api">;
    readonly targetHours: SourcedValue<number, "illustrative">;
    readonly illustrativeScore: SourcedValue<number, "illustrative">;
    readonly illustrativeBedtimeWindow: SourcedValue<string, "illustrative">;
    readonly illustrativeHypnogram: SourcedValue<true, "illustrative">;
    readonly illustrativeStages: SourcedValue<true, "illustrative">;
  };
  readonly hrv: {
    readonly todayMs: SourcedValue<number | null, "api">;
    readonly status: SourcedValue<ApiDashboard["hrv"]["hrv_status"], "api">;
    readonly statusLabel: SourcedValue<string, "api">;
    readonly tone: SourcedValue<MetricTone, "api">;
    readonly basalRangeMs: SourcedValue<[number, number] | null, "api">;
    readonly basalLabel: SourcedValue<string, "api">;
    readonly mean7dMs: SourcedValue<number | null, "api">;
    readonly peak14dMs: SourcedValue<number | null, "api">;
    readonly peak14dDateLabel: SourcedValue<string | null, "api">;
    readonly deltaVsBaselineMs: SourcedValue<number | null, "api">;
    readonly deltaVsBaselinePct: SourcedValue<number | null, "api">;
    readonly zScoreToday: SourcedValue<number | null, "api">;
    readonly positionPct: SourcedValue<number, "api">;
    readonly lowConfidence: SourcedValue<boolean, "api">;
    readonly series7d: SourcedValue<readonly DashboardHrvPoint[], "api">;
    readonly series14d: SourcedValue<readonly DashboardHrvPoint[], "api">;
    readonly series30d: SourcedValue<readonly DashboardHrvPoint[], "api">;
    readonly illustrativeNightWindow: SourcedValue<string, "illustrative">;
  };
  readonly restingHr: {
    readonly todayBpm: SourcedValue<number | null, "api">;
    readonly deltaBpm: SourcedValue<number | null, "api">;
    readonly statusLabel: SourcedValue<string, "api">;
    readonly tone: SourcedValue<MetricTone, "api">;
    readonly typicalRangeBpm: SourcedValue<[number, number] | null, "api">;
    readonly avg14dBpm: SourcedValue<number | null, "api">;
    readonly series7d: SourcedValue<readonly DashboardRhrPoint[], "api">;
    readonly series14d: SourcedValue<readonly DashboardRhrPoint[], "api">;
    readonly series30d: SourcedValue<readonly DashboardRhrPoint[], "api">;
    readonly illustrativeNocturnalAvgBpm: SourcedValue<number, "illustrative">;
    readonly illustrativeHrr1Min: SourcedValue<number, "illustrative">;
  };
  readonly load: {
    readonly acwr: SourcedValue<number | null, "api">;
    readonly acwrStatus: SourcedValue<ApiDashboard["load"]["acwr_status"], "api">;
    readonly acwrLabel: SourcedValue<string, "api">;
    readonly tone: SourcedValue<MetricTone, "api">;
    readonly dailySystemicLoadAu: SourcedValue<number, "api">;
    readonly interferenceHigh: SourcedValue<boolean, "api">;
    readonly safetyFlags: SourcedValue<readonly ApiSafetyFlag[], "api">;
    readonly dailyLoad7d: SourcedValue<readonly DashboardDailyLoadPoint[], "api">;
    readonly summaryNote: SourcedValue<string, "api">;
    readonly illustrativeCardioFatiguePct: SourcedValue<number, "illustrative">;
    readonly illustrativeCnsFatiguePct: SourcedValue<number, "illustrative">;
    readonly illustrativeCnsRecoveryPct: SourcedValue<number, "illustrative">;
  };
  readonly nutrition: {
    readonly plannedKcal: SourcedValue<number, "api">;
    readonly restKcal: SourcedValue<number, "api">;
    readonly baseGoalKcal: SourcedValue<number, "api">;
    readonly goalDeltaKcal: SourcedValue<number, "api">;
    readonly trainingKcal: SourcedValue<number, "api">;
    readonly redsFloorTriggered: SourcedValue<boolean, "api">;
    readonly targetProteinG: SourcedValue<number, "api">;
    readonly targetCarbsG: SourcedValue<number, "api">;
    readonly targetFatG: SourcedValue<number, "api">;
    readonly intake: SourcedValue<
      { kcal: number; proteinG: number; carbsG: number; fatG: number } | null,
      "api"
    >;
    readonly weeklyBankNetKcal: SourcedValue<number, "api">;
    readonly weeklyBankAdjKcal: SourcedValue<number, "api">;
    readonly weekBalanceDays: SourcedValue<readonly DashboardWeekBalanceDay[], "api">;
    readonly fueling: {
      readonly preChoRangeG: SourcedValue<[number, number], "api">;
      readonly intraChoRangeGPerH: SourcedValue<[number, number], "api">;
      readonly requiresGlucoseFructoseMix: SourcedValue<boolean, "api">;
      readonly postProG: SourcedValue<number, "api">;
      readonly postChoRangeG: SourcedValue<[number, number], "api">;
      readonly illustrativePreExample: SourcedValue<string, "illustrative">;
      readonly illustrativePreHydrationMl: SourcedValue<string, "illustrative">;
      readonly illustrativePostExample: SourcedValue<string, "illustrative">;
      readonly illustrativePostHydrationMl: SourcedValue<string, "illustrative">;
    };
    readonly illustrativeHydrationL: SourcedValue<string, "illustrative">;
  };
  readonly illustrativeHealthExtras: {
    readonly fitnessAgeYears: SourcedValue<number, "illustrative">;
    readonly fitnessAgeDeltaLabel: SourcedValue<string, "illustrative">;
    readonly readinessScore: SourcedValue<number, "illustrative">;
    readonly stepsCount: SourcedValue<number, "illustrative">;
    readonly stepsGoal: SourcedValue<number, "illustrative">;
    readonly stepsDistanceKm: SourcedValue<number, "illustrative">;
    readonly stepsDeltaLabel: SourcedValue<string, "illustrative">;
    readonly respirationRpm: SourcedValue<number, "illustrative">;
    readonly spo2Pct: SourcedValue<number, "illustrative">;
    readonly weight: SourcedValue<
      {
        startKg: number;
        goalKg: number;
        weeklyRateLabel: string;
        heightM: number;
        bodyWaterPct: number;
        bodyWaterKg: number;
      },
      "illustrative"
    >;
  };
}

const HRV_STATUS_META: Record<
  ApiDashboard["hrv"]["hrv_status"],
  { label: string; tone: MetricTone }
> = {
  calibrating: { label: "Calibrando", tone: "caution" },
  optimal: { label: "Equilibrado", tone: "optimal" },
  suppressed_moderate: { label: "Algo bajo", tone: "caution" },
  suppressed_critical: { label: "Crítica", tone: "alert" },
  parasympathetic_saturation_alert: { label: "Atípico", tone: "caution" },
};

const ACWR_STATUS_META: Record<
  ApiDashboard["load"]["acwr_status"],
  { label: string; tone: MetricTone }
> = {
  underloaded: { label: "Carga baja", tone: "caution" },
  optimal: { label: "Óptima", tone: "optimal" },
  caution: { label: "Precaución", tone: "caution" },
  spike: { label: "Pico de carga", tone: "alert" },
  cold_start: { label: "Calibrando", tone: "caution" },
};

const WORKOUT_DISCIPLINE_LABELS: Record<ApiWorkoutEntry["discipline"], string> = {
  running: "Carrera",
  strength: "Fuerza",
  mobility: "Movilidad",
  other_cardio: "Cardio",
};

/** Label for an API value this build does not know yet: shown instead of failing the screen. */
const UNCLASSIFIED_LABEL = "Sin clasificar";
const UNCLASSIFIED_META: { label: string; tone: MetricTone } = {
  label: UNCLASSIFIED_LABEL,
  tone: "neutral",
};

// The generated types cover today's API; a newer API can still send a key missing from a map.
function lookupOrFallback<V>(map: Readonly<Record<string, V>>, key: string, fallback: V): V {
  return Object.hasOwn(map, key) ? (map[key] as V) : fallback;
}

function hrvStatusMeta(status: string): { label: string; tone: MetricTone } {
  return lookupOrFallback(HRV_STATUS_META, status, UNCLASSIFIED_META);
}

function acwrStatusMeta(status: string): { label: string; tone: MetricTone } {
  return lookupOrFallback(ACWR_STATUS_META, status, UNCLASSIFIED_META);
}

export function workoutDisciplineLabel(discipline: string): string {
  return lookupOrFallback<string>(WORKOUT_DISCIPLINE_LABELS, discipline, UNCLASSIFIED_LABEL);
}

export function formatSleepDurationEs(hours: number | null, compact = false): string {
  if (hours == null || !Number.isFinite(hours)) return "Sin datos";
  const totalMinutes = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = String(totalMinutes % 60).padStart(2, "0");
  return compact ? `${h}h ${m}m` : `${h} h ${m} m`;
}

/** Illustrative wake-up times (minutes after midnight) for the demo bedtime window. */
export const ILLUSTRATIVE_WAKE_MINUTES = { rested: 7 * 60 + 12, alert: 6 * 60 + 25 } as const;

function formatClockEs(minutesOfDay: number): string {
  const wrapped = ((minutesOfDay % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const m = String(wrapped % 60).padStart(2, "0");
  return `${h}:${m}`;
}

/** Bedtime window that matches the measured duration ("23:20 – 07:12" for 7 h 52 m). */
export function formatSleepWindowEs(
  sleepMinutes: number,
  wakeMinutes: number,
  separator = " – ",
): string {
  return `${formatClockEs(wakeMinutes - sleepMinutes)}${separator}${formatClockEs(wakeMinutes)}`;
}

export function formatPaceEs(durationMin: number, distanceM: number): string {
  const secondsPerKm = Math.round((durationMin * 60_000) / distanceM);
  const min = Math.floor(secondsPerKm / 60);
  const sec = String(secondsPerKm % 60).padStart(2, "0");
  return `${min}:${sec} /km`;
}

export function formatIntegerEs(value: number): string {
  return Math.round(value).toLocaleString("es-ES", { useGrouping: "always" });
}

export function formatSignedIntegerEs(value: number): string {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${formatIntegerEs(rounded)}`;
  if (rounded < 0) return `−${formatIntegerEs(Math.abs(rounded))}`;
  return "0";
}

/** One decimal with an explicit sign; a value that rounds to zero shows «0,0», never «−0,0». */
export function formatSignedOneDecimalEs(value: number): string {
  const tenths = Math.round(Math.abs(value) * 10) * Math.sign(value);
  const magnitude = (Math.abs(tenths) / 10).toLocaleString("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (tenths > 0) return `+${magnitude}`;
  if (tenths < 0) return `−${magnitude}`;
  return magnitude;
}

export function formatFixedEs(value: number, digits: number): string {
  return value.toLocaleString("es-ES", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatChoRangeEs([low, high]: [number, number]): string {
  const lo = Math.round(low);
  const hi = Math.round(high);
  if (lo === hi) return formatIntegerEs(lo);
  return `${formatIntegerEs(lo)}–${formatIntegerEs(hi)}`;
}

function buildLatestActivity(workouts: readonly ApiWorkoutEntry[]): DashboardLatestActivity | null {
  const last = workouts.at(-1);
  if (!last) return null;

  const title = workoutDisciplineLabel(last.discipline);
  const dateLabel = formatCompactWorkoutDateEs(last.date);
  const parts: string[] = [];

  if (last.distance_m != null && last.distance_m > 0) {
    const km = (last.distance_m / 1000).toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    parts.push(`${km} km`);
    if (last.discipline === "running") {
      parts.push(formatPaceEs(last.duration_min, last.distance_m));
    }
  }
  parts.push(`${formatIntegerEs(last.duration_min)} min`);
  if (last.hr_avg_bpm != null) {
    parts.push(`${Math.round(last.hr_avg_bpm)} lpm`);
  }

  const loadBadge =
    last.srpe == null ? "Sin valorar" : `Carga +${formatIntegerEs(last.duration_min * last.srpe)}`;

  return {
    title,
    dateLabel,
    metricsSummary: parts.join(" · "),
    loadBadge,
    discipline: last.discipline,
  };
}

function buildFitnessStatus(
  fitness: ApiDashboard["fitness"],
  safety: ApiDashboard["safety"],
): { label: string; tone: MetricTone } {
  if (fitness.status === "insufficient_data" || fitness.fitness_score == null) {
    return { label: "Sin datos", tone: "caution" };
  }
  const hasCriticalVeto = safety.flags.some(
    (flag) =>
      flag === "SEVERE_BIOMETRIC_ANOMALY" || flag === "VETO_Z4_Z5" || flag === "OVERLOAD_SPIKE",
  );
  if (hasCriticalVeto || fitness.fitness_score < 60) {
    return { label: "Fatiga crítica", tone: "alert" };
  }
  if (fitness.fitness_score < 78 || safety.flags.length > 0) {
    return { label: "Moderado", tone: "caution" };
  }
  return { label: "Óptimo", tone: "optimal" };
}

function computeHrvPositionPct(hrv: ApiDashboard["hrv"]): number {
  if (hrv.z_score_today != null && Number.isFinite(hrv.z_score_today)) {
    // Map z-score [-2.5, +2.0] onto [10%, 90%], centered around 54% at z = 0.
    const raw = 54 + hrv.z_score_today * 18;
    return Math.round(Math.max(8, Math.min(92, raw)));
  }
  if (hrv.hrv_status === "suppressed_critical") return 14;
  if (hrv.hrv_status === "suppressed_moderate") return 30;
  if (hrv.hrv_status === "parasympathetic_saturation_alert") return 84;
  return 54;
}

function buildLoadSummaryNote(
  load: ApiDashboard["load"],
  hrv: ApiDashboard["hrv"],
  safety: ApiDashboard["safety"],
): string {
  if (safety.flags.includes("VETO_Z4_Z5") || safety.flags.includes("SEVERE_BIOMETRIC_ANOMALY")) {
    return "VHR por debajo del umbral de seguridad o carga elevada. Se bloquea la alta intensidad Z4–Z5.";
  }
  if (load.acwr_status === "spike") {
    return "Pico de carga aguda respecto a la crónica. Conviene reducir volumen y priorizar recuperación.";
  }
  if (load.acwr_status === "caution") {
    return "Carga en zona de precaución. Controla la intensidad y vigila el descanso nocturno.";
  }
  if (load.acwr_status === "cold_start") {
    return "Calibrando historial de carga aguda y crónica con las primeras sesiones registradas.";
  }
  if (load.acwr_status === "underloaded") {
    return "Carga reciente baja respecto a tu línea base. Margen amplio para progresar de forma gradual.";
  }
  if (hrv.hrv_status === "optimal" && load.interference_high) {
    return "Recuperación estable con doble estímulo reciente. Respeta la separación entre carrera y fuerza.";
  }
  return "Carga equilibrada en zona óptima (0,80–1,30) y buena asimilación del entrenamiento.";
}

function buildRestingHrStatus(deltaBpm: number | null): { label: string; tone: MetricTone } {
  if (deltaBpm == null || !Number.isFinite(deltaBpm)) {
    return { label: "Calibrando", tone: "caution" };
  }
  const rounded = Math.round(deltaBpm);
  if (deltaBpm >= 5) {
    return { label: `Elevada (+${rounded} lpm)`, tone: "alert" };
  }
  if (deltaBpm >= 3) {
    return { label: `Algo elevada (+${rounded} lpm)`, tone: "caution" };
  }
  return { label: "En rango basal", tone: "optimal" };
}

function mapHrvSeries(
  slots: readonly AxisDaySlot[],
  daysByDate: ReadonlyMap<string, ApiDayEntry>,
  basalRangeMs: [number, number] | null,
  useShortDateLabel: boolean,
): DashboardHrvPoint[] {
  return slots.map((slot) => {
    const day = daysByDate.get(slot.isoDate);
    const rounded = day?.hrv_ms != null ? Math.round(day.hrv_ms) : null;
    const isOutOfRange =
      rounded != null && basalRangeMs != null
        ? rounded < basalRangeMs[0] || rounded > basalRangeMs[1]
        : false;
    return {
      day: slot.weekdayKey,
      label: useShortDateLabel ? slot.shortDateLabel : slot.weekdayKey,
      shortDateLabel: slot.shortDateLabel,
      isoDate: slot.isoDate,
      valueMs: rounded,
      isOutOfRange,
      isToday: slot.isToday,
    };
  });
}

function mapRhrSeries(
  slots: readonly AxisDaySlot[],
  daysByDate: ReadonlyMap<string, ApiDayEntry>,
  useShortDateLabel: boolean,
): DashboardRhrPoint[] {
  return slots.map((slot) => {
    const day = daysByDate.get(slot.isoDate);
    return {
      day: slot.weekdayKey,
      label: useShortDateLabel ? slot.shortDateLabel : slot.weekdayKey,
      shortDateLabel: slot.shortDateLabel,
      isoDate: slot.isoDate,
      bpm: day?.hr_rest_bpm != null ? Math.round(day.hr_rest_bpm) : null,
      isToday: slot.isToday,
    };
  });
}

/**
 * Pure deterministic mapper from GET /api/v1/users/{id}/dashboard (generated OpenAPI type)
 * to the mobile tabs view model, explicitly tagging every field as "api" or "illustrative".
 */
export function mapApiDashboardToView(
  dashboard: ApiDashboard,
  scenarioId: DemoScenarioId,
): DashboardViewModel {
  const { as_of: asOf, days, workouts, fitness, hrv, load, safety, nutrition, profile } = dashboard;
  const daysByDate = new Map<string, ApiDayEntry>(days.map((d) => [d.date, d]));
  const todayDay = daysByDate.get(asOf) ?? days.at(-1);

  const slots7d = lastNDays(asOf, 7);
  const slots14d = lastNDays(asOf, 14);
  const slots30d = lastNDays(asOf, 30);

  // Fitness
  const fitnessStatus = buildFitnessStatus(fitness, safety);
  const restWeight = fitness.active_weights.rest ?? 0.3;
  const nutritionWeight = fitness.active_weights.nutrition ?? 0.3;
  const activityWeight = fitness.active_weights.activity ?? 0.4;

  // Rolling 7-day consistency ending today (asOf is always the rightmost column)
  const workoutsByDate = new Map<string, ApiWorkoutEntry[]>();
  for (const w of workouts) {
    const existing = workoutsByDate.get(w.date);
    if (existing) {
      existing.push(w);
    } else {
      workoutsByDate.set(w.date, [w]);
    }
  }
  const weekDays: DashboardConsistencyDay[] = slots7d.map((slot) => {
    const dayWorkouts = workoutsByDate.get(slot.isoDate) ?? [];
    const status: DashboardConsistencyDay["status"] =
      dayWorkouts.length > 0 ? "completed" : slot.isToday ? "today" : "rest";
    const summary =
      dayWorkouts.length > 0
        ? dayWorkouts.map((w) => workoutDisciplineLabel(w.discipline)).join(" + ")
        : slot.isToday
          ? "Sesión de hoy"
          : "Descanso";
    return {
      dayKey: slot.weekdayKey,
      isoDate: slot.isoDate,
      dayNumber: slot.dayNumber,
      dateLabel: formatCompactWorkoutDateEs(slot.isoDate),
      status,
      isToday: slot.isToday,
      summary,
    };
  });
  const completedCount = slots7d.reduce(
    (sum, slot) => sum + (workoutsByDate.get(slot.isoDate)?.length ?? 0),
    0,
  );

  // Sleep (exact date lookup on last 7 calendar days ending asOf)
  const sleepTargetHours = 7.5;
  const sleepBars: DashboardSleepBar[] = slots7d.map((slot) => {
    const day = daysByDate.get(slot.isoDate);
    const hours = day?.sleep_hours ?? null;
    return {
      day: slot.weekdayKey,
      isoDate: slot.isoDate,
      shortDateLabel: slot.shortDateLabel,
      hours,
      metGoal: hours != null && hours >= sleepTargetHours,
      isToday: slot.isToday,
    };
  });
  const sleepValues7d = sleepBars
    .map((bar) => bar.hours)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const avg7dSleepHours =
    sleepValues7d.length > 0
      ? sleepValues7d.reduce((acc, v) => acc + v, 0) / sleepValues7d.length
      : null;
  const todaySleepHours = todayDay?.sleep_hours ?? null;
  const todaySleepEff =
    todayDay?.sleep_efficiency_pct != null ? Math.round(todayDay.sleep_efficiency_pct) : null;

  // HRV
  const hrvMeta = hrvStatusMeta(hrv.hrv_status);
  const basalRangeMs: [number, number] | null = hrv.swc1_range
    ? [Math.round(Math.exp(hrv.swc1_range[0])), Math.round(Math.exp(hrv.swc1_range[1]))]
    : null;
  const todayHrvMs = todayDay?.hrv_ms != null ? Math.round(todayDay.hrv_ms) : null;
  const hrvSeries7d = mapHrvSeries(slots7d, daysByDate, basalRangeMs, false);
  const hrvSeries14d = mapHrvSeries(slots14d, daysByDate, basalRangeMs, true);
  const hrvSeries30d = mapHrvSeries(slots30d, daysByDate, basalRangeMs, true);
  const hrvValues7d = hrvSeries7d
    .map((pt) => pt.valueMs)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const mean7dMs =
    hrv.ln_hrv_7d_mean != null
      ? Math.round(Math.exp(hrv.ln_hrv_7d_mean))
      : hrvValues7d.length > 0
        ? Math.round(hrvValues7d.reduce((acc, v) => acc + v, 0) / hrvValues7d.length)
        : null;

  let peak14dMs: number | null = null;
  let peak14dDateLabel: string | null = null;
  for (const day of days) {
    if (day.hrv_ms != null && (peak14dMs == null || day.hrv_ms > peak14dMs)) {
      peak14dMs = Math.round(day.hrv_ms);
      peak14dDateLabel = formatDayMonthShortEs(day.date);
    }
  }

  const baselineCenterMs = hrv.baseline_mean != null ? Math.exp(hrv.baseline_mean) : null;
  const deltaVsBaselineMs =
    todayHrvMs != null && baselineCenterMs != null
      ? Math.round(todayHrvMs - baselineCenterMs)
      : null;
  const deltaVsBaselinePct =
    todayHrvMs != null && baselineCenterMs != null && baselineCenterMs > 0
      ? Math.round(((todayHrvMs - baselineCenterMs) / baselineCenterMs) * 100)
      : null;

  // Resting HR
  const todayRhrBpm = todayDay?.hr_rest_bpm != null ? Math.round(todayDay.hr_rest_bpm) : null;
  const rhrValues = days
    .map((d) => d.hr_rest_bpm)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const typicalRangeBpm: [number, number] | null =
    rhrValues.length > 0
      ? [Math.round(Math.min(...rhrValues)), Math.round(Math.max(...rhrValues))]
      : null;
  const avg14dBpm =
    rhrValues.length > 0
      ? Math.round((rhrValues.reduce((acc, v) => acc + v, 0) / rhrValues.length) * 10) / 10
      : null;
  const rhrStatus = buildRestingHrStatus(hrv.rhr_delta_bpm);

  // Load & ACWR (exact date lookup on last 7 calendar days ending asOf)
  const acwrMeta = acwrStatusMeta(load.acwr_status);
  const acwrLabel =
    load.acwr != null ? `${formatFixedEs(load.acwr, 2)} · ${acwrMeta.label}` : acwrMeta.label;
  const dailyLoad7d: DashboardDailyLoadPoint[] = slots7d.map((slot) => {
    const day = daysByDate.get(slot.isoDate);
    return {
      day: slot.weekdayKey,
      isoDate: slot.isoDate,
      shortDateLabel: slot.shortDateLabel,
      loadAu: day != null ? Math.round(day.training_load_au) : null,
      isToday: slot.isToday,
    };
  });

  // Nutrition (rolling last 7 days ending today so today is always the rightmost column)
  const planned = nutrition.planned;
  const rest = nutrition.rest;
  const todayIntake = todayDay?.nutrition
    ? {
        kcal: Math.round(todayDay.nutrition.intake_kcal),
        proteinG: Math.round(todayDay.nutrition.protein_g),
        carbsG: Math.round(todayDay.nutrition.carbs_g),
        fatG: Math.round(todayDay.nutrition.fat_g),
      }
    : null;
  const balanceByDate = new Map(
    nutrition.week_balance.map((item) => [item.date, Math.round(item.balance_kcal)]),
  );
  const weekBalanceDays: DashboardWeekBalanceDay[] = slots7d.map((slot) => {
    const rawBalance = balanceByDate.get(slot.isoDate);
    if (slot.isToday) {
      return {
        day: slot.weekdayKey,
        isoDate: slot.isoDate,
        shortDateLabel: slot.shortDateLabel,
        balanceKcal: rawBalance ?? null,
        label: rawBalance != null && rawBalance !== 0 ? formatSignedIntegerEs(rawBalance) : "",
        kind: "today",
        isToday: true,
      };
    }
    if (rawBalance == null) {
      return {
        day: slot.weekdayKey,
        isoDate: slot.isoDate,
        shortDateLabel: slot.shortDateLabel,
        balanceKcal: null,
        label: "",
        kind: "empty",
        isToday: false,
      };
    }
    if (rawBalance < -15) {
      return {
        day: slot.weekdayKey,
        isoDate: slot.isoDate,
        shortDateLabel: slot.shortDateLabel,
        balanceKcal: rawBalance,
        label: formatSignedIntegerEs(rawBalance),
        kind: "save",
        isToday: false,
      };
    }
    if (rawBalance > 15) {
      return {
        day: slot.weekdayKey,
        isoDate: slot.isoDate,
        shortDateLabel: slot.shortDateLabel,
        balanceKcal: rawBalance,
        label: formatSignedIntegerEs(rawBalance),
        kind: "reserve",
        isToday: false,
      };
    }
    return {
      day: slot.weekdayKey,
      isoDate: slot.isoDate,
      shortDateLabel: slot.shortDateLabel,
      balanceKcal: rawBalance,
      label: "",
      kind: "target",
      isToday: false,
    };
  });

  const isAlertProfile =
    fitnessStatus.tone === "alert" || hrvMeta.tone === "alert" || acwrMeta.tone === "alert";
  const sleepWindowFor = (separator?: string): string =>
    todaySleepHours != null
      ? formatSleepWindowEs(
          Math.round(todaySleepHours * 60),
          isAlertProfile ? ILLUSTRATIVE_WAKE_MINUTES.alert : ILLUSTRATIVE_WAKE_MINUTES.rested,
          separator,
        )
      : "Sin datos";

  return {
    scenarioId,
    userId: SCENARIO_TO_DEMO_USER_ID[scenarioId],
    displayLabel: apiValue(profile.display_label),
    asOf: apiValue(asOf),
    headerDateLong: apiValue(formatLongDateEs(asOf)),
    headerDateShort: apiValue(`Hoy, ${formatDayMonthShortEs(asOf)}`),
    headerWeekdayShort: apiValue(formatWeekdayDayShortEs(asOf)),
    asOfDayShort: apiValue(formatDayMonthShortEs(asOf)),
    weeklyHistory: apiValue(
      dashboard.weekly_history.map((week) => ({
        weekStartIso: week.week_start,
        rangeLabel: `${formatDayMonthShortEs(week.week_start)} – ${formatDayMonthShortEs(week.week_end)}`,
        sessionsPlanned: week.sessions_planned,
        sessionsDone: week.sessions_done,
        sessionsMissed: week.sessions_missed,
        loadAu: Math.round(week.training_load_au),
      })),
    ),
    fitness: {
      total: apiValue(fitness.fitness_score != null ? Math.round(fitness.fitness_score) : null),
      rest: apiValue(fitness.rest_score != null ? Math.round(fitness.rest_score) : null),
      nutrition: apiValue(
        fitness.nutrition_score != null ? Math.round(fitness.nutrition_score) : null,
      ),
      activity: apiValue(
        fitness.activity_score != null ? Math.round(fitness.activity_score) : null,
      ),
      weights: apiValue({
        rest: restWeight,
        nutrition: nutritionWeight,
        activity: activityWeight,
      }),
      status: apiValue(fitness.status),
      statusLabel: apiValue(fitnessStatus.label),
      tone: apiValue(fitnessStatus.tone),
    },
    consistency: {
      weekDays: apiValue(weekDays),
      completedCount: apiValue(completedCount),
      workouts: apiValue(workouts),
      latestActivity: apiValue(buildLatestActivity(workouts)),
      streakWeeks: illustrativeValue(8),
      bestStreakWeeks: illustrativeValue(14),
    },
    sleep: {
      durationHours: apiValue(todaySleepHours),
      durationLabel: apiValue(formatSleepDurationEs(todaySleepHours)),
      efficiencyPct: apiValue(todaySleepEff),
      efficiencyLabel: apiValue(
        todaySleepEff != null ? `Eficiencia ${todaySleepEff} %` : "Sin datos",
      ),
      avg7dHours: apiValue(avg7dSleepHours),
      avg7dLabel: apiValue(
        avg7dSleepHours != null
          ? `Media ${formatSleepDurationEs(avg7dSleepHours, true)}`
          : "Sin media 7D",
      ),
      debt7dHours: apiValue(hrv.sleep_debt_7d_hours),
      sevenDayBars: apiValue(sleepBars),
      targetHours: illustrativeValue(sleepTargetHours),
      illustrativeScore: illustrativeValue(isAlertProfile ? 45 : 86),
      illustrativeBedtimeWindow: illustrativeValue(sleepWindowFor()),
      illustrativeHypnogram: illustrativeValue(true),
      illustrativeStages: illustrativeValue(true),
    },
    hrv: {
      todayMs: apiValue(todayHrvMs),
      status: apiValue(hrv.hrv_status),
      statusLabel: apiValue(hrvMeta.label),
      tone: apiValue(hrvMeta.tone),
      basalRangeMs: apiValue(basalRangeMs),
      basalLabel: apiValue(
        basalRangeMs ? `Basal ${basalRangeMs[0]}–${basalRangeMs[1]} ms` : "Calibrando",
      ),
      mean7dMs: apiValue(mean7dMs),
      peak14dMs: apiValue(peak14dMs),
      peak14dDateLabel: apiValue(peak14dDateLabel),
      deltaVsBaselineMs: apiValue(deltaVsBaselineMs),
      deltaVsBaselinePct: apiValue(deltaVsBaselinePct),
      zScoreToday: apiValue(hrv.z_score_today),
      positionPct: apiValue(computeHrvPositionPct(hrv)),
      lowConfidence: apiValue(hrv.low_confidence),
      series7d: apiValue(hrvSeries7d),
      series14d: apiValue(hrvSeries14d),
      series30d: apiValue(hrvSeries30d),
      illustrativeNightWindow: illustrativeValue(sleepWindowFor("–")),
    },
    restingHr: {
      todayBpm: apiValue(todayRhrBpm),
      deltaBpm: apiValue(hrv.rhr_delta_bpm),
      statusLabel: apiValue(rhrStatus.label),
      tone: apiValue(rhrStatus.tone),
      typicalRangeBpm: apiValue(typicalRangeBpm),
      avg14dBpm: apiValue(avg14dBpm),
      series7d: apiValue(mapRhrSeries(slots7d, daysByDate, false)),
      series14d: apiValue(mapRhrSeries(slots14d, daysByDate, true)),
      series30d: apiValue(mapRhrSeries(slots30d, daysByDate, true)),
      illustrativeNocturnalAvgBpm: illustrativeValue((todayRhrBpm ?? 54) + 2),
      illustrativeHrr1Min: illustrativeValue(-34),
    },
    load: {
      acwr: apiValue(load.acwr),
      acwrStatus: apiValue(load.acwr_status),
      acwrLabel: apiValue(acwrLabel),
      tone: apiValue(acwrMeta.tone),
      dailySystemicLoadAu: apiValue(Math.round(load.daily_systemic_load_au)),
      interferenceHigh: apiValue(load.interference_high),
      safetyFlags: apiValue(safety.flags),
      dailyLoad7d: apiValue(dailyLoad7d),
      summaryNote: apiValue(buildLoadSummaryNote(load, hrv, safety)),
      illustrativeCardioFatiguePct: illustrativeValue(isAlertProfile ? 84 : 62),
      illustrativeCnsFatiguePct: illustrativeValue(isAlertProfile ? 78 : 44),
      illustrativeCnsRecoveryPct: illustrativeValue(isAlertProfile ? 48 : 88),
    },
    nutrition: {
      plannedKcal: apiValue(Math.round(planned.kcal_today)),
      restKcal: apiValue(Math.round(rest.kcal_today)),
      baseGoalKcal: apiValue(Math.round(planned.kcal_base_goal)),
      goalDeltaKcal: apiValue(Math.round(planned.kcal_base_goal - planned.kcal_base)),
      trainingKcal: apiValue(
        Math.max(0, Math.round(planned.kcal_reds_floor - rest.kcal_reds_floor)),
      ),
      redsFloorTriggered: apiValue(planned.reds_floor_triggered),
      targetProteinG: apiValue(Math.round(planned.protein_g)),
      targetCarbsG: apiValue(Math.round(planned.carbs_g)),
      targetFatG: apiValue(Math.round(planned.fat_g)),
      intake: apiValue(todayIntake),
      weeklyBankNetKcal: apiValue(Math.round(nutrition.weekly_bank_net_kcal)),
      weeklyBankAdjKcal: apiValue(Math.round(planned.weekly_bank_adj_kcal)),
      weekBalanceDays: apiValue(weekBalanceDays),
      fueling: {
        preChoRangeG: apiValue(planned.pre_workout_cho_g_range),
        intraChoRangeGPerH: apiValue(planned.planned_intra_cho_g_per_h_range),
        requiresGlucoseFructoseMix: apiValue(planned.requires_glucose_fructose_mix),
        postProG: apiValue(Math.round(planned.post_workout_pro_g)),
        postChoRangeG: apiValue(planned.post_workout_cho_g_range),
        illustrativePreExample: illustrativeValue("1 plátano grande + 2 tostadas con miel"),
        illustrativePreHydrationMl: illustrativeValue("370–515 mL"),
        illustrativePostExample: illustrativeValue(
          "Yogur proteico + 50 g avena + fruta de temporada",
        ),
        illustrativePostHydrationMl: illustrativeValue("450–675 mL"),
      },
      illustrativeHydrationL: illustrativeValue("2,8 L"),
    },
    illustrativeHealthExtras: {
      fitnessAgeYears: illustrativeValue(24),
      fitnessAgeDeltaLabel: illustrativeValue("−5 vs cronológica"),
      readinessScore: illustrativeValue(isAlertProfile ? 46 : 82),
      stepsCount: illustrativeValue(9420),
      stepsGoal: illustrativeValue(10000),
      stepsDistanceKm: illustrativeValue(6.8),
      stepsDeltaLabel: illustrativeValue("+840 pasos vs media 7D"),
      respirationRpm: illustrativeValue(13.8),
      spo2Pct: illustrativeValue(98),
      weight: illustrativeValue({
        startKg: 76.2,
        goalKg: 72.0,
        weeklyRateLabel: "−0,30 kg/sem",
        heightM: 1.78,
        bodyWaterPct: 61.4,
        bodyWaterKg: 45.1,
      }),
    },
  };
}
