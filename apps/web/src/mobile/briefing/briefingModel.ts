import type {
  BriefingDecision,
  DailyBriefingState,
  DayPlanItem,
  GymRoutine,
  MuscleGroupTag,
  ScenarioProfile,
  SessionLogEntry,
} from "../types";

export const BRIEFING_AI_NOTICE =
  "Propuesta generada con IA · Orientación deportiva, no consejo médico.";

export const BRIEFING_DATE_LABEL = "Viernes, 4 de diciembre";

export const AGAINST_RECOMMENDATION_LABEL = "Hecho contra la recomendación";

export type BriefingSlideId = "db01" | "db02" | "db03" | "db04" | "db05" | "db05b";

export const SLIDE_TITLES: Record<BriefingSlideId, string> = {
  db01: "Tu día",
  db02: "Sueño",
  db03: "Recuperación",
  db04: "Estado general",
  db05: "Decisión de hoy",
  db05b: "Gimnasio",
};

export const MUSCLE_GROUP_LABELS: Record<MuscleGroupTag, string> = {
  chest: "Pecho",
  back: "Espalda",
  shoulders: "Hombros",
  arms: "Brazos",
  core: "Core",
  quads: "Cuádriceps",
  hamstrings: "Isquiotibiales",
  glutes: "Glúteos",
  calves: "Gemelos",
};

/** Returns the gym routine shown on DB_05b, only for an optimal day with gym access. */
export function getDualGymRoutine(profile: ScenarioProfile): GymRoutine | null {
  if (profile.briefing.kind !== "optimal" || !profile.hasGymAccess) return null;
  return profile.savedRoutines.find((routine) => routine.id === profile.activeRoutineId) ?? null;
}

export function getBriefingSlides(profile: ScenarioProfile): BriefingSlideId[] {
  const base: BriefingSlideId[] = ["db01", "db02", "db03", "db04", "db05"];
  return getDualGymRoutine(profile) ? [...base, "db05b"] : base;
}

export function getTodayPlanItem(days: DayPlanItem[]): DayPlanItem | null {
  return days.find((day) => day.status === "today" || day.status === "reallocated") ?? null;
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

export function getLatestAlternativeLog(logs: SessionLogEntry[]): SessionLogEntry | null {
  return logs.find((entry) => entry.category === "alternative") ?? null;
}

export interface SleepStageShare {
  key: "deep" | "rem" | "light" | "awake";
  label: string;
  percent: number;
  color: string;
}

/** Deterministic mock split of sleep stages derived from the sleep score (0 means no data). */
export function getSleepStages(sleepScore: number): SleepStageShare[] {
  if (sleepScore <= 0) return [];
  const deep = Math.round(10 + sleepScore / 10);
  const rem = Math.round(15 + sleepScore / 15);
  const awake = Math.max(3, Math.round(20 - sleepScore / 6));
  const light = 100 - deep - rem - awake;
  return [
    { key: "deep", label: "Profundo", percent: deep, color: "#3A38A8" },
    { key: "rem", label: "REM", percent: rem, color: "#5856D6" },
    { key: "light", label: "Ligero", percent: light, color: "#A9A8EC" },
    { key: "awake", label: "Despierto", percent: awake, color: "#E0244D" },
  ];
}
