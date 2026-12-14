import type {
  Dashboard as ApiDashboard,
  DayEntry as ApiDayEntry,
  SafetyFlag as ApiSafetyFlag,
  WorkoutEntry as ApiWorkoutEntry,
} from "../../api/client";
import type { ScenarioId, WeekdayKey } from "../types";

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

export type MetricTone = "optimal" | "caution" | "alert";

export interface DashboardConsistencyDay {
  dayKey: WeekdayKey;
  isoDate: string;
  dayNumber: number;
  dateLabel: string;
  status: "completed" | "today" | "planned" | "rest";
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
  hours: number | null;
  metGoal: boolean;
  isToday: boolean;
}

export interface DashboardHrvPoint {
  label: string;
  isoDate: string;
  valueMs: number | null;
  isOutOfRange: boolean;
  isToday: boolean;
}

export interface DashboardRhrPoint {
  label: string;
  isoDate: string;
  bpm: number | null;
  isToday: boolean;
}

export interface DashboardDailyLoadPoint {
  day: WeekdayKey;
  isoDate: string;
  loadAu: number;
  isToday: boolean;
}

export interface DashboardWeekBalanceDay {
  day: WeekdayKey;
  isoDate: string;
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

const WEEKDAY_KEYS_MON_FIRST: readonly WeekdayKey[] = ["L", "M", "X", "J", "V", "S", "D"];

const SHORT_MONTHS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

const LONG_MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

const LONG_WEEKDAYS_SUN_FIRST = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

const SHORT_WEEKDAYS_SUN_FIRST = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

export const HRV_STATUS_META: Record<
  ApiDashboard["hrv"]["hrv_status"],
  { label: string; tone: MetricTone }
> = {
  calibrating: { label: "Calibrando", tone: "caution" },
  optimal: { label: "Equilibrado", tone: "optimal" },
  suppressed_moderate: { label: "Algo bajo", tone: "caution" },
  suppressed_critical: { label: "Crítica", tone: "alert" },
  parasympathetic_saturation_alert: { label: "Atípico", tone: "caution" },
};

export const ACWR_STATUS_META: Record<
  ApiDashboard["load"]["acwr_status"],
  { label: string; tone: MetricTone }
> = {
  underloaded: { label: "Carga baja", tone: "caution" },
  optimal: { label: "Óptima", tone: "optimal" },
  caution: { label: "Precaución", tone: "caution" },
  spike: { label: "Pico de carga", tone: "alert" },
  cold_start: { label: "Calibrando", tone: "caution" },
};

export const WORKOUT_DISCIPLINE_LABELS: Record<ApiWorkoutEntry["discipline"], string> = {
  running: "Carrera",
  strength: "Fuerza",
  mobility: "Movilidad",
  other_cardio: "Cardio",
};

function parseIsoUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2026, (m ?? 12) - 1, d ?? 5, 12, 0, 0));
}

function formatIsoUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getWeekdayKeyFromIso(isoDate: string): WeekdayKey {
  const utcDay = parseIsoUtc(isoDate).getUTCDay();
  const monFirstIdx = (utcDay + 6) % 7;
  return WEEKDAY_KEYS_MON_FIRST[monFirstIdx] ?? "L";
}

/** ISO dates of the Monday–Sunday week containing `isoDate`. */
export function getWeekDatesOf(isoDate: string): string[] {
  const base = parseIsoUtc(isoDate);
  const mondayOffset = (base.getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => {
    const current = new Date(base);
    current.setUTCDate(base.getUTCDate() - mondayOffset + index);
    return formatIsoUtc(current);
  });
}

export function formatLongDateEs(isoDate: string): string {
  const d = parseIsoUtc(isoDate);
  const weekday = LONG_WEEKDAYS_SUN_FIRST[d.getUTCDay()] ?? "Sábado";
  const month = LONG_MONTHS_ES[d.getUTCMonth()] ?? "diciembre";
  return `${weekday}, ${d.getUTCDate()} de ${month} de ${d.getUTCFullYear()}`;
}

export function formatDayMonthShortEs(isoDate: string): string {
  const d = parseIsoUtc(isoDate);
  const month = SHORT_MONTHS_ES[d.getUTCMonth()] ?? "dic";
  return `${d.getUTCDate()} ${month}`;
}

export function formatWeekdayDayShortEs(isoDate: string): string {
  const d = parseIsoUtc(isoDate);
  const weekday = LONG_WEEKDAYS_SUN_FIRST[d.getUTCDay()] ?? "Sábado";
  const month = SHORT_MONTHS_ES[d.getUTCMonth()] ?? "dic";
  return `${weekday}, ${d.getUTCDate()} ${month}`;
}

export function formatCompactWorkoutDateEs(isoDate: string): string {
  const d = parseIsoUtc(isoDate);
  const weekday = SHORT_WEEKDAYS_SUN_FIRST[d.getUTCDay()] ?? "Sáb";
  const month = SHORT_MONTHS_ES[d.getUTCMonth()] ?? "dic";
  return `${weekday}, ${d.getUTCDate()} ${month}`;
}

export function formatSleepDurationEs(hours: number | null, compact = false): string {
  if (hours == null || !Number.isFinite(hours)) return "Sin datos";
  const totalMinutes = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = String(totalMinutes % 60).padStart(2, "0");
  return compact ? `${h}h ${m}m` : `${h} h ${m} m`;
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

  const title = WORKOUT_DISCIPLINE_LABELS[last.discipline];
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
  days: readonly ApiDayEntry[],
  asOf: string,
  basalRangeMs: [number, number] | null,
  useShortDateLabel: boolean,
): DashboardHrvPoint[] {
  return days.map((day) => {
    const isToday = day.date === asOf;
    const rounded = day.hrv_ms != null ? Math.round(day.hrv_ms) : null;
    const isOutOfRange =
      rounded != null && basalRangeMs != null
        ? rounded < basalRangeMs[0] || rounded > basalRangeMs[1]
        : false;
    return {
      label: isToday
        ? "Hoy"
        : useShortDateLabel
          ? formatDayMonthShortEs(day.date)
          : getWeekdayKeyFromIso(day.date),
      isoDate: day.date,
      valueMs: rounded,
      isOutOfRange,
      isToday,
    };
  });
}

function mapRhrSeries(
  days: readonly ApiDayEntry[],
  asOf: string,
  useShortDateLabel: boolean,
): DashboardRhrPoint[] {
  return days.map((day) => {
    const isToday = day.date === asOf;
    return {
      label: isToday
        ? "Hoy"
        : useShortDateLabel
          ? formatDayMonthShortEs(day.date)
          : getWeekdayKeyFromIso(day.date),
      isoDate: day.date,
      bpm: day.hr_rest_bpm != null ? Math.round(day.hr_rest_bpm) : null,
      isToday,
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
  const todayDay = days.find((d) => d.date === asOf) ?? days.at(-1);
  const last7Days = days.slice(-7);

  // Fitness
  const fitnessStatus = buildFitnessStatus(fitness, safety);
  const restWeight = fitness.active_weights.rest ?? 0.3;
  const nutritionWeight = fitness.active_weights.nutrition ?? 0.3;
  const activityWeight = fitness.active_weights.activity ?? 0.4;

  // Weekly consistency from workouts in weekOf(as_of)
  const weekIsoDates = getWeekDatesOf(asOf);
  const workoutsByDate = new Map<string, ApiWorkoutEntry[]>();
  for (const w of workouts) {
    const existing = workoutsByDate.get(w.date);
    if (existing) {
      existing.push(w);
    } else {
      workoutsByDate.set(w.date, [w]);
    }
  }
  const weekDays: DashboardConsistencyDay[] = weekIsoDates.map((isoDate) => {
    const dayWorkouts = workoutsByDate.get(isoDate) ?? [];
    const dayNumber = Number(isoDate.slice(8, 10));
    const isToday = isoDate === asOf;
    const isFuture = isoDate > asOf;
    const status: DashboardConsistencyDay["status"] =
      dayWorkouts.length > 0 ? "completed" : isToday ? "today" : isFuture ? "planned" : "rest";
    const summary =
      dayWorkouts.length > 0
        ? dayWorkouts.map((w) => WORKOUT_DISCIPLINE_LABELS[w.discipline]).join(" + ")
        : isToday
          ? "Sesión de hoy"
          : isFuture
            ? "Planificada"
            : "Descanso";
    return {
      dayKey: getWeekdayKeyFromIso(isoDate),
      isoDate,
      dayNumber,
      dateLabel: formatCompactWorkoutDateEs(isoDate),
      status,
      summary,
    };
  });
  const completedCount = weekIsoDates.reduce(
    (sum, iso) => sum + (workoutsByDate.get(iso)?.length ?? 0),
    0,
  );

  // Sleep
  const sleepTargetHours = 7.5;
  const sleepValues7d = last7Days
    .map((d) => d.sleep_hours)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const avg7dSleepHours =
    sleepValues7d.length > 0
      ? sleepValues7d.reduce((acc, v) => acc + v, 0) / sleepValues7d.length
      : null;
  const todaySleepHours = todayDay?.sleep_hours ?? null;
  const todaySleepEff =
    todayDay?.sleep_efficiency_pct != null ? Math.round(todayDay.sleep_efficiency_pct) : null;
  const sleepBars: DashboardSleepBar[] = last7Days.map((d) => ({
    day: getWeekdayKeyFromIso(d.date),
    isoDate: d.date,
    hours: d.sleep_hours,
    metGoal: d.sleep_hours != null && d.sleep_hours >= sleepTargetHours,
    isToday: d.date === asOf,
  }));

  // HRV
  const hrvMeta = HRV_STATUS_META[hrv.hrv_status];
  const basalRangeMs: [number, number] | null = hrv.swc1_range
    ? [Math.round(Math.exp(hrv.swc1_range[0])), Math.round(Math.exp(hrv.swc1_range[1]))]
    : null;
  const todayHrvMs = todayDay?.hrv_ms != null ? Math.round(todayDay.hrv_ms) : null;
  const hrvValues7d = last7Days
    .map((d) => d.hrv_ms)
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

  // Load & ACWR
  const acwrMeta = ACWR_STATUS_META[load.acwr_status];
  const acwrLabel =
    load.acwr != null ? `${formatFixedEs(load.acwr, 2)} · ${acwrMeta.label}` : acwrMeta.label;
  const dailyLoad7d: DashboardDailyLoadPoint[] = last7Days.map((d) => ({
    day: getWeekdayKeyFromIso(d.date),
    isoDate: d.date,
    loadAu: Math.round(d.training_load_au),
    isToday: d.date === asOf,
  }));

  // Nutrition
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
  const weekBalanceDays: DashboardWeekBalanceDay[] = weekIsoDates.map((isoDate) => {
    const isToday = isoDate === asOf;
    const rawBalance = balanceByDate.get(isoDate);
    if (isToday) {
      return {
        day: getWeekdayKeyFromIso(isoDate),
        isoDate,
        balanceKcal: rawBalance ?? null,
        label: rawBalance != null && rawBalance !== 0 ? formatSignedIntegerEs(rawBalance) : "",
        kind: "today",
        isToday: true,
      };
    }
    if (rawBalance == null) {
      return {
        day: getWeekdayKeyFromIso(isoDate),
        isoDate,
        balanceKcal: null,
        label: "",
        kind: isoDate > asOf ? "empty" : "target",
        isToday: false,
      };
    }
    if (rawBalance < -15) {
      return {
        day: getWeekdayKeyFromIso(isoDate),
        isoDate,
        balanceKcal: rawBalance,
        label: formatSignedIntegerEs(rawBalance),
        kind: "save",
        isToday: false,
      };
    }
    if (rawBalance > 15) {
      return {
        day: getWeekdayKeyFromIso(isoDate),
        isoDate,
        balanceKcal: rawBalance,
        label: formatSignedIntegerEs(rawBalance),
        kind: "reserve",
        isToday: false,
      };
    }
    return {
      day: getWeekdayKeyFromIso(isoDate),
      isoDate,
      balanceKcal: rawBalance,
      label: "",
      kind: "target",
      isToday: false,
    };
  });

  const isAlertProfile =
    fitnessStatus.tone === "alert" || hrvMeta.tone === "alert" || acwrMeta.tone === "alert";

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
        todaySleepEff != null ? `Eficiencia ${todaySleepEff}%` : "Sin datos",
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
      illustrativeBedtimeWindow: illustrativeValue("23:24 – 07:12"),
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
      series7d: apiValue(mapHrvSeries(last7Days, asOf, basalRangeMs, false)),
      series14d: apiValue(mapHrvSeries(days, asOf, basalRangeMs, true)),
      illustrativeNightWindow: illustrativeValue("23:24–07:12"),
    },
    restingHr: {
      todayBpm: apiValue(todayRhrBpm),
      deltaBpm: apiValue(hrv.rhr_delta_bpm),
      statusLabel: apiValue(rhrStatus.label),
      tone: apiValue(rhrStatus.tone),
      typicalRangeBpm: apiValue(typicalRangeBpm),
      avg14dBpm: apiValue(avg14dBpm),
      series7d: apiValue(mapRhrSeries(last7Days, asOf, false)),
      series14d: apiValue(mapRhrSeries(days, asOf, true)),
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
