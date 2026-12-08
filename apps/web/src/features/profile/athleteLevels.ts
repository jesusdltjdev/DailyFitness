import type { AthleteLevel, AthleteLevels, DisciplineLevel } from "../../api/client";
import { formatDay } from "../summary/format";

export type LevelDiscipline = keyof AthleteLevels;

export type LevelOption = {
  id: AthleteLevel;
  label: string;
  definition: string;
};

const LEVEL_BY_ID: Record<AthleteLevel, LevelOption> = {
  beginner: {
    id: "beginner",
    label: "Principiante",
    definition: "Menos de 6 meses entrenando con regularidad",
  },
  intermediate: {
    id: "intermediate",
    label: "Intermedio",
    definition: "De 6 meses a 3 años entrenando con regularidad",
  },
  experienced: {
    id: "experienced",
    label: "Con experiencia",
    definition: "3 años o más entrenando con regularidad",
  },
};

export const ATHLETE_LEVEL_OPTIONS: readonly LevelOption[] = [
  LEVEL_BY_ID.beginner,
  LEVEL_BY_ID.intermediate,
  LEVEL_BY_ID.experienced,
];

export const LEVEL_DISCIPLINES: readonly LevelDiscipline[] = ["running", "strength"];

export const DISCIPLINE_LABELS: Record<LevelDiscipline, string> = {
  running: "Carrera",
  strength: "Fuerza",
};

export const BEGINNER_NOTE = "Principiante: menos de 6 meses entrenando con regularidad.";

const LEVEL_RANK: Record<AthleteLevel, number> = {
  beginner: 0,
  intermediate: 1,
  experienced: 2,
};

export const levelLabel = (level: AthleteLevel): string => LEVEL_BY_ID[level].label;

export const levelDefinition = (level: AthleteLevel): string => LEVEL_BY_ID[level].definition;

/** A personal profile needs first-use setup until both disciplines have a recorded origin. */
export const needsFirstUseLevels = (levels: AthleteLevels): boolean =>
  levels.running.origin === null || levels.strength.origin === null;

/** Reason derived from the deterministic transition in app/domain/athlete_level.py. */
export function autoChangeReason(previous: AthleteLevel | null, current: AthleteLevel): string {
  if (previous === null || previous === current) {
    return "Ajuste automático según tu constancia reciente.";
  }
  if (LEVEL_RANK[current] < LEVEL_RANK[previous]) {
    return "26 semanas sin sesiones registradas de esta disciplina.";
  }
  if (previous === "beginner" && current === "intermediate") {
    return "Constancia mantenida durante 6 meses (26 semanas).";
  }
  if (previous === "intermediate" && current === "experienced") {
    return "Constancia mantenida durante 3 años.";
  }
  return "Constancia mantenida en tu historial de entrenamiento.";
}

export function autoChangeHeadline(discipline: LevelDiscipline, info: DisciplineLevel): string {
  const name = DISCIPLINE_LABELS[discipline];
  const dateSuffix = info.changed_on ? ` el ${formatDay(info.changed_on)}` : "";
  if (info.previous_level && info.previous_level !== info.level) {
    return `${name} cambió automáticamente de ${levelLabel(info.previous_level)} a ${levelLabel(info.level)}${dateSuffix}.`;
  }
  return `${name} se actualizó automáticamente a ${levelLabel(info.level)}${dateSuffix}.`;
}
