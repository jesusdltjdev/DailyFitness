import { formatLongDateNoYearEs } from "../data/chartDateAxis";
import type { DashboardViewModel } from "../data/dashboardMapper";
import { CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import {
  type BriefingDecision,
  type DailyBriefingState,
  type DayPlanItem,
  type GymRoutine,
  isDemoScenario,
  MOBILE_AI_NOTICE,
  type MuscleGroupTag,
  type ScenarioProfile,
  type SessionLogEntry,
} from "../types";

export const BRIEFING_AI_NOTICE = MOBILE_AI_NOTICE;

export const BRIEFING_DATE_LABEL = formatLongDateNoYearEs(CANONICAL_MOCK_DATE_ISO);

export const AGAINST_RECOMMENDATION_LABEL = "Hecho contra la recomendación";

export type BriefingSlideId =
  | "db01"
  | "db02"
  | "db03"
  | "db04"
  | "db04b"
  | "db05"
  | "db05b"
  | "db06a"
  | "db06b";

export const SLIDE_TITLES: Record<BriefingSlideId, string> = {
  db01: "Tu día",
  db02: "Sueño de anoche",
  db03: "Variabilidad cardíaca",
  db04: "Estado general",
  db04b: "Recomendación del Coach",
  db05: "Decisión de hoy",
  db05b: "Gimnasio",
  db06a: "Nutrición para hoy",
  db06b: "Nutrición para hoy",
};

export const MUSCLE_GROUP_LABELS: Record<MuscleGroupTag, string> = {
  chest: "Pecho",
  back: "Espalda",
  shoulders: "Hombros",
  arms: "Tríceps",
  core: "Core",
  quads: "Cuádriceps",
  hamstrings: "Isquiotibiales",
  glutes: "Glúteos",
  calves: "Gemelos",
};

export interface AuroraStyle {
  height: number;
  background: string;
}

/** Exact Penpot Aurora_Top ambient gradient wash per slide. */
export function getAuroraStyle(slideId: BriefingSlideId, profile: ScenarioProfile): AuroraStyle {
  const today = getTodayPlanItem(profile.week1Days);

  switch (slideId) {
    case "db01":
      return {
        height: 240,
        background:
          "radial-gradient(ellipse 92% 92% at 50% -16%, rgba(255, 232, 204, 0.48), rgba(242, 242, 247, 0) 78%)",
      };
    case "db02":
      return {
        height: 260,
        background:
          "radial-gradient(ellipse 92% 92% at 50% -16%, rgba(199, 194, 248, 0.50), rgba(242, 242, 247, 0) 78%)",
      };
    case "db03":
      return {
        height: 220,
        background:
          "radial-gradient(ellipse 92% 92% at 50% -16%, rgba(194, 224, 255, 0.42), rgba(242, 242, 247, 0) 78%)",
      };
    case "db04":
      return {
        height: 220,
        background:
          "radial-gradient(ellipse 92% 92% at 50% -16%, rgba(36, 161, 72, 0.16), rgba(242, 242, 247, 0) 78%)",
      };
    case "db04b":
      return {
        height: 220,
        background:
          "radial-gradient(ellipse 88% 88% at 50% -10%, rgba(0, 122, 255, 0.16), rgba(242, 242, 247, 0) 78%)",
      };
    case "db05":
      if (today?.sessionType === "rest" && profile.briefing.kind !== "missed_session") {
        return {
          height: 270,
          background:
            "linear-gradient(180deg, rgba(195, 240, 211, 0.58) 0%, rgba(242, 242, 247, 0) 100%)",
        };
      }
      return {
        height: 220,
        background:
          "radial-gradient(ellipse 85% 85% at 50% 0%, rgba(0, 122, 255, 0.16), rgba(0, 122, 255, 0.05) 55%, rgba(242, 242, 247, 0) 100%)",
      };
    case "db05b":
      return {
        height: 220,
        background:
          "radial-gradient(ellipse 85% 85% at 50% 0%, rgba(249, 115, 22, 0.16), rgba(249, 115, 22, 0.05) 55%, rgba(242, 242, 247, 0) 100%)",
      };
    case "db06a":
    case "db06b":
      return {
        height: 280,
        background:
          "linear-gradient(180deg, rgba(195, 240, 211, 0.62) 0%, rgba(242, 242, 247, 0) 100%)",
      };
  }
}

/** Returns the gym routine shown on DB_05b, only for an optimal day with gym access. */
export function getDualGymRoutine(profile: ScenarioProfile): GymRoutine | null {
  if (profile.briefing.kind !== "optimal" || !profile.hasGymAccess) return null;
  return profile.savedRoutines.find((routine) => routine.id === profile.activeRoutineId) ?? null;
}

/** Determines whether Slide 6 uses DB_06b (gym focus / after DB_05b) or DB_06a (running). */
export function getNutritionSlideId(profile: ScenarioProfile): "db06a" | "db06b" {
  const today = getTodayPlanItem(profile.week1Days);
  if (getDualGymRoutine(profile) !== null) return "db06b";
  if (profile.focus === "muscle" || today?.sessionType === "strength") return "db06b";
  return "db06a";
}

export function getBriefingSlides(profile: ScenarioProfile): BriefingSlideId[] {
  const today = getTodayPlanItem(profile.week1Days);
  const base: BriefingSlideId[] = isDemoScenario(profile.id)
    ? ["db01", "db02", "db03", "db04", "db04b", "db05"]
    : ["db01", "db02", "db03", "db04", "db05"];
  if (today?.sessionType === "rest" && profile.briefing.kind !== "missed_session") {
    return base;
  }
  const hasGym = getDualGymRoutine(profile) !== null;
  const nutritionSlide = getNutritionSlideId(profile);
  return hasGym ? [...base, "db05b", nutritionSlide] : [...base, nutritionSlide];
}

export function getTodayPlanItem(days: DayPlanItem[]): DayPlanItem | null {
  return (
    days.find((day) => day.status === "today") ??
    days.find((day) => day.status === "reallocated") ??
    null
  );
}

export type StartSessionTarget = "live_gym" | "running_pre_session";

interface StartSessionContext {
  isRestMode: boolean;
  /** Strength sessions only start when the user has a gym and an active routine. */
  hasGymRoutine: boolean;
}

/** Same rules the Entreno tab uses to decide which session today's card opens. */
export function resolveStartSessionTarget(
  todayItem: DayPlanItem | null,
  { isRestMode, hasGymRoutine }: StartSessionContext,
): StartSessionTarget | null {
  if (isRestMode || todayItem === null) return null;
  if (
    todayItem.status === "missed" ||
    todayItem.status === "rest" ||
    todayItem.sessionType === "rest"
  ) {
    return null;
  }
  if (todayItem.sessionType === "strength") return hasGymRoutine ? "live_gym" : null;
  return "running_pre_session";
}

interface TrainingSlides {
  running: boolean;
  gym: boolean;
}

/**
 * Which slides the Resumen "Entrenamiento" card pages through: the running (or rest) slide
 * unless today is strength-only, plus a gym preview on any training day with a gym routine.
 */
export function resolveTrainingSlides(
  todayItem: DayPlanItem | null,
  { isRestMode, hasGymRoutine }: StartSessionContext,
): TrainingSlides {
  const isTrainingDay =
    todayItem !== null &&
    todayItem.status !== "missed" &&
    todayItem.status !== "rest" &&
    todayItem.sessionType !== "rest";
  return {
    running: isRestMode || todayItem?.sessionType !== "strength",
    gym: !isRestMode && hasGymRoutine && isTrainingDay,
  };
}

export function getDecisionStatusLabel(briefing: DailyBriefingState): string {
  const labels: Record<BriefingDecision, string> = {
    pending: "Pendiente",
    accepted_change:
      briefing.kind === "optimal" || briefing.kind === "cold_start"
        ? "Sesión aceptada"
        : "Cambio aceptado",
    kept_plan: "Plan mantenido",
    logged_alternative: "Alternativa registrada",
  };
  return labels[briefing.decision];
}

export function getConfirmationText(profile: ScenarioProfile): string {
  const { briefing } = profile;
  switch (briefing.decision) {
    case "kept_plan":
      return `Plan mantenido: ${briefing.storedPlanTitle}.`;
    case "logged_alternative":
      return `Alternativa registrada. El límite de seguridad de hoy sigue siendo ${briefing.proposedTitle}.`;
    case "accepted_change":
      if (briefing.kind === "missed_session") {
        if (briefing.missedSessionAdjustment?.outcome === "discarded") {
          return "Ajuste confirmado: sesión descartada sin acumular carga.";
        }
        if (briefing.missedSessionAdjustment?.outcome === "reallocated") {
          return `Reajuste aceptado: ${briefing.missedSessionAdjustment.reallocatedSummary}.`;
        }
        return `Reajuste aceptado: ${briefing.proposedTitle}.`;
      }
      if (briefing.kind === "optimal" || briefing.kind === "cold_start") {
        return `Sesión aceptada: ${briefing.proposedTitle}.`;
      }
      return `Cambio aceptado: ${briefing.proposedTitle}. El plan guardado no cambia.`;
    case "pending":
      return "";
  }
}

export function getLatestAlternativeLog(logs: SessionLogEntry[]): SessionLogEntry | null {
  return logs.find((entry) => entry.category === "alternative") ?? null;
}

export interface SleepStageShare {
  key: "deep" | "rem" | "light" | "awake";
  label: string;
  percent: number;
  durationLabel: string;
  color: string;
}

/** Parses Spanish duration labels like "7 h 52 m" into total minutes. */
export function parseSleepMinutes(label: string): number {
  const hoursMatch = label.match(/(\d+)\s*h/);
  const minsMatch = label.match(/(\d+)\s*m/);
  const hours = hoursMatch ? Number(hoursMatch[1]) : 0;
  const mins = minsMatch ? Number(minsMatch[1]) : 0;
  return hours * 60 + mins;
}

function formatCompactDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** Deterministic mock split of sleep stages matching Penpot DB_02 colors & durations. */
export function getSleepStages(
  sleepScore: number,
  sleepDurationLabel = "7 h 52 m",
): SleepStageShare[] {
  if (sleepScore <= 0) return [];
  const totalMinutes = Math.max(180, parseSleepMinutes(sleepDurationLabel) || 444);
  const deep = Math.round(11 + sleepScore / 8);
  const rem = Math.round(14 + sleepScore / 9);
  const awake = Math.max(4, Math.round(19 - sleepScore / 6));
  const light = Math.max(30, 100 - deep - rem - awake);

  return [
    {
      key: "deep",
      label: "Profundo",
      percent: deep,
      durationLabel: formatCompactDuration((totalMinutes * deep) / 100),
      color: "#5856D6",
    },
    {
      key: "rem",
      label: "REM",
      percent: rem,
      durationLabel: formatCompactDuration((totalMinutes * rem) / 100),
      color: "#0066DB",
    },
    {
      key: "light",
      label: "Ligero",
      percent: light,
      durationLabel: formatCompactDuration((totalMinutes * light) / 100),
      color: "#007AFF",
    },
    {
      key: "awake",
      label: "Despierto",
      percent: awake,
      durationLabel: formatCompactDuration((totalMinutes * awake) / 100),
      color: "#E06500",
    },
  ];
}

export interface HrvBaselineBounds {
  low: number;
  high: number;
  avg7d: number;
  markerPercent: number;
  peakMs: number;
  peakCaption: string;
  dailyPoints: ReadonlyArray<{
    day: string;
    value: number;
    spread: number;
    isLow: boolean;
    isToday?: boolean;
  }>;
}

type HrvDailyPoint = HrvBaselineBounds["dailyPoints"][number];

function illustrativeHrvPoints(mid: number, low: number, todayVal: number): HrvDailyPoint[] {
  const offsets = [0, -14, 2, -1, 4, -2];
  const days = ["S", "D", "L", "M", "X", "J"];
  return [
    ...days.map((day, idx) => {
      const value = Math.max(32, mid + (offsets[idx] ?? 0));
      return { day, value, spread: 7, isLow: value < low };
    }),
    { day: "Hoy", value: todayVal, spread: 7, isLow: todayVal < low, isToday: true },
  ];
}

function measuredHrvPoints(trend: DashboardViewModel["hrv"], low: number): HrvDailyPoint[] {
  return trend.series7d.value.flatMap((point) =>
    point.valueMs == null
      ? []
      : [
          {
            day: point.isToday ? "Hoy" : point.day,
            value: point.valueMs,
            spread: 7,
            isLow: point.valueMs < low,
            isToday: point.isToday,
          },
        ],
  );
}

/**
 * HRV card model for the Briefing. With the dashboard loaded it uses the measured basal range,
 * 7-day series, 7-day mean and 14-day peak (the same figures as Salud); otherwise it falls back
 * to an illustrative series built from the profile snapshot.
 */
export function getHrvChartModel(
  profile: ScenarioProfile,
  trend?: DashboardViewModel["hrv"] | null,
): HrvBaselineBounds {
  const { hrvMs, hrvRangeLabel } = profile.health;
  const rangeMatch = hrvRangeLabel.match(/(\d+)[–-](\d+)/);
  const basal = trend?.basalRangeMs.value;
  const low = basal ? basal[0] : rangeMatch ? Number(rangeMatch[1]) : 58;
  const high = basal ? basal[1] : rangeMatch ? Number(rangeMatch[2]) : 74;
  const mid = Math.round((low + high) / 2);

  // Map HRV onto the 4-zone Penpot bar (low-18 .. high+14 -> 6% .. 94%)
  const minVal = low - 18;
  const maxVal = high + 14;
  const rawPct = hrvMs > 0 ? ((hrvMs - minVal) / (maxVal - minVal)) * 100 : 50;
  const markerPercent = Math.max(6, Math.min(94, Math.round(rawPct)));

  const measured = trend ? measuredHrvPoints(trend, low) : [];
  const dailyPoints =
    measured.length > 0 ? measured : illustrativeHrvPoints(mid, low, hrvMs > 0 ? hrvMs : mid);
  const avg7d =
    trend?.mean7dMs.value ??
    Math.round(dailyPoints.reduce((acc, item) => acc + item.value, 0) / dailyPoints.length);

  const measuredPeak = trend?.peak14dMs.value ?? null;
  if (measuredPeak != null) {
    const peakDate = trend?.peak14dDateLabel.value;
    return {
      low,
      high,
      avg7d,
      markerPercent,
      peakMs: measuredPeak,
      peakCaption: peakDate ? `14 días · ${peakDate}` : "14 días",
      dailyPoints,
    };
  }
  const peakMs = hrvMs > 0 ? hrvMs + 26 : 0;
  return { low, high, avg7d, markerPercent, peakMs, peakCaption: "03:40 h · +6", dailyPoints };
}

export interface AcwrModel {
  ratioLabel: string;
  ratioValue: number;
  statusLabel: string;
  badgeLabel: string;
  acuteLoad: number;
  chronicLoad: number;
  isAlert: boolean;
}

export function getAcwrModel(profile: ScenarioProfile): AcwrModel {
  const match = profile.health.acwrLabel.match(/(\d+[,.]\d+)/);
  const ratioLabel = (match?.[1] ?? "1,06").replace(".", ",");
  const ratioValue = Number(ratioLabel.replace(",", ".")) || 1.06;
  const isAlert = ratioValue >= 1.3 || profile.briefing.hasSafetyVeto;
  const chronicLoad = profile.isColdStart ? 0 : 573;
  const acuteLoad = profile.isColdStart ? 0 : Math.round(chronicLoad * ratioValue);

  if (profile.isColdStart) {
    return {
      ratioLabel: "—",
      ratioValue: 0,
      statusLabel: "Calibrando",
      badgeLabel: "Día 1",
      acuteLoad: 0,
      chronicLoad: 0,
      isAlert: false,
    };
  }

  return {
    ratioLabel,
    ratioValue,
    statusLabel: isAlert ? "Alerta" : ratioValue >= 1.18 ? "Moderado" : "Óptimo",
    badgeLabel: isAlert ? "Sobrecarga" : ratioValue >= 1.18 ? "Controlar" : "Productivo",
    acuteLoad,
    chronicLoad,
    isAlert,
  };
}

export function formatKcal(value: number): string {
  return new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(Math.round(value));
}

export function getMuscleSummaryText(muscleGroups: MuscleGroupTag[]): string {
  if (muscleGroups.length === 0) return "Cuerpo completo";
  const primary = muscleGroups.slice(0, 3).map((tag) => MUSCLE_GROUP_LABELS[tag]);
  const secondary = muscleGroups.slice(3).map((tag) => MUSCLE_GROUP_LABELS[tag]);
  if (secondary.length === 0) return `Primarios: ${primary.join(", ")}`;
  return `Primarios: ${primary.join(", ")} · Sec.: ${secondary.join(", ")}`;
}
