import type {
  AthleteLevel,
  ExerciseHistoryItem,
  ExerciseInfo,
  ExerciseSuggestion,
  Routine,
  RoutineExercise,
  RoutineRequest,
  RoutineSet,
  SessionSummaryResult,
} from "../../../api/client";
import { DEFAULT_REST_SECONDS, newSet } from "../draft";
import type { DraftExercise } from "../session";

export const MAX_ROUTINES = 10;
export const MAX_EXERCISES = 12;
export const MAX_SETS = 6;
export const WEIGHT_MIN = 0;
export const WEIGHT_MAX = 500;
export const WEIGHT_STEP = 0.5;
export const REPS_MIN = 1;
export const REPS_MAX = 50;

export const FIXED_ROUTINE_NAMES: ReadonlyArray<NonNullable<RoutineRequest["fixed_name"]>> = [
  "Cuerpo completo",
  "Torso",
  "Pierna",
  "Empuje",
  "Tirón",
  "Rutina A",
  "Rutina B",
  "Rutina C",
];

export const RPE_OPTIONS: ReadonlyArray<NonNullable<RoutineSet["target_rpe"]>> = [
  5, 6, 7, 8, 9, 10,
];

export const REST_OPTIONS: ReadonlyArray<NonNullable<RoutineSet["rest_s"]>> = [
  30, 60, 90, 120, 150, 180, 240, 300,
];

export const LEVEL_LABELS: Record<AthleteLevel, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  experienced: "Con experiencia",
};

export const GROUP_LABELS: Record<ExerciseInfo["primary_group"], string> = {
  pecho_hombro: "Pecho y hombro",
  espalda: "Espalda",
  pierna: "Pierna y glúteo",
  brazos_core: "Brazos y core",
};

export interface RoutineSetDraft {
  key: string;
  weight: string;
  reps: string;
  targetRpe: RoutineSet["target_rpe"];
  restS: RoutineSet["rest_s"];
}

export interface RoutineExerciseDraft {
  key: string;
  exerciseId: RoutineExercise["exercise_id"];
  sets: RoutineSetDraft[];
}

export interface RoutineDraft {
  routineId: string | null;
  fixedName: RoutineRequest["fixed_name"];
  exercises: RoutineExerciseDraft[];
}

export function formatRest(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${mins} min` : `${mins} min ${rem} s`;
}

export function formatWeight(kg: number): string {
  return `${kg.toLocaleString("es-ES")} kg`;
}

export function emptyRoutineDraft(): RoutineDraft {
  return {
    routineId: null,
    fixedName: null,
    exercises: [],
  };
}

export function draftFromRoutine(routine: Routine): RoutineDraft {
  return {
    routineId: routine.routine_id,
    fixedName: routine.fixed_name,
    exercises: routine.exercises.map((ex) => ({
      key: crypto.randomUUID(),
      exerciseId: ex.exercise_id,
      sets: ex.sets.map((s) => ({
        key: crypto.randomUUID(),
        weight: String(s.weight_kg),
        reps: String(s.reps),
        targetRpe: s.target_rpe ?? null,
        restS: s.rest_s ?? null,
      })),
    })),
  };
}

export function createRoutineSetDraft(
  from?: Partial<Omit<RoutineSetDraft, "key">>,
): RoutineSetDraft {
  return {
    key: crypto.randomUUID(),
    weight: from?.weight ?? "0",
    reps: from?.reps ?? "8",
    targetRpe: from?.targetRpe ?? null,
    restS: from?.restS ?? null,
  };
}

function suggestedWeight(historyItem?: ExerciseHistoryItem): string {
  const previous = historyItem?.last_sets.find((s) => !s.is_warmup) ?? historyItem?.last_sets[0];
  if (!previous) return "0";
  const clamped = Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, previous.weight_kg));
  const snapped = Math.round(clamped * 2) / 2;
  return String(snapped);
}

/** Pre-fills an exercise using level suggestions (always editable by the athlete). */
export function buildSuggestedExercise(
  exerciseId: RoutineExercise["exercise_id"],
  suggestion?: ExerciseSuggestion,
  historyItem?: ExerciseHistoryItem,
): RoutineExerciseDraft {
  const setCount = Math.min(MAX_SETS, Math.max(1, suggestion?.sets ?? 3));
  const reps = String(Math.min(REPS_MAX, Math.max(REPS_MIN, suggestion?.reps_min ?? 8)));
  const weight = suggestedWeight(historyItem);
  const targetRpe = suggestion?.target_rpe ?? 7;
  const restS = suggestion?.rest_s ?? 90;

  return {
    key: crypto.randomUUID(),
    exerciseId,
    sets: Array.from({ length: setCount }, () =>
      createRoutineSetDraft({ weight, reps, targetRpe, restS }),
    ),
  };
}

export function stepWeight(current: string, delta: number): string {
  const parsed = Number(current.replace(",", "."));
  const base = Number.isFinite(parsed) && current.trim() !== "" ? parsed : 0;
  const next = Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, base + delta));
  return String(Math.round(next * 2) / 2);
}

export function stepReps(current: string, delta: number): string {
  const parsed = Number(current);
  const base = Number.isFinite(parsed) && current.trim() !== "" ? Math.round(parsed) : REPS_MIN;
  const next = Math.min(REPS_MAX, Math.max(REPS_MIN, base + delta));
  return String(next);
}

export function validateRoutineSet(set: RoutineSetDraft): {
  value: RoutineSet | null;
  error: string | null;
} {
  const rawWeight = set.weight.trim().replace(",", ".");
  const weight = Number(rawWeight);
  if (
    rawWeight === "" ||
    !Number.isFinite(weight) ||
    weight < WEIGHT_MIN ||
    weight > WEIGHT_MAX ||
    Math.abs(weight * 2 - Math.round(weight * 2)) > 1e-9
  ) {
    return {
      value: null,
      error: "El peso debe estar entre 0 y 500 kg en pasos de 0,5.",
    };
  }

  const rawReps = set.reps.trim();
  const reps = Number(rawReps);
  if (rawReps === "" || !Number.isInteger(reps) || reps < REPS_MIN || reps > REPS_MAX) {
    return {
      value: null,
      error: "Las repeticiones deben ser un número entero entre 1 y 50.",
    };
  }

  return {
    value: {
      weight_kg: Math.round(weight * 2) / 2,
      reps,
      target_rpe: set.targetRpe ?? null,
      rest_s: set.restS ?? null,
    },
    error: null,
  };
}

export function validateRoutineDraft(draft: RoutineDraft): {
  payload: RoutineRequest | null;
  errors: string[];
} {
  const errors: string[] = [];
  if (draft.exercises.length < 1) {
    errors.push("Añade al menos 1 ejercicio a la rutina.");
  } else if (draft.exercises.length > MAX_EXERCISES) {
    errors.push(`Una rutina puede tener como máximo ${MAX_EXERCISES} ejercicios.`);
  }

  const exercises: RoutineExercise[] = [];
  for (let i = 0; i < draft.exercises.length; i += 1) {
    const ex = draft.exercises[i];
    if (!ex) continue;
    if (ex.sets.length < 1 || ex.sets.length > MAX_SETS) {
      errors.push(`Cada ejercicio debe tener entre 1 y ${MAX_SETS} series.`);
      continue;
    }
    const sets: RoutineSet[] = [];
    for (let j = 0; j < ex.sets.length; j += 1) {
      const setDraft = ex.sets[j];
      if (!setDraft) continue;
      const checked = validateRoutineSet(setDraft);
      if (!checked.value) {
        errors.push(`Ejercicio ${i + 1}, serie ${j + 1}: ${checked.error}`);
      } else {
        sets.push(checked.value);
      }
    }
    if (sets.length === ex.sets.length) {
      exercises.push({ exercise_id: ex.exerciseId, sets });
    }
  }

  if (errors.length > 0) {
    return { payload: null, errors };
  }

  return {
    payload: {
      fixed_name: draft.fixedName ?? null,
      exercises,
    },
    errors: [],
  };
}

/** Mirrors the API's deterministic muscle-group base name when `fixed_name` is null. */
export function previewAutoBaseName(
  exercises: RoutineExerciseDraft[],
  catalog: ExerciseInfo[],
): string | null {
  const counts = new Map<ExerciseInfo["primary_group"], number>();
  const order: ExerciseInfo["primary_group"][] = [];
  for (const ex of exercises) {
    const info = catalog.find((c) => c.exercise_id === ex.exerciseId);
    if (!info) continue;
    if (!counts.has(info.primary_group)) {
      order.push(info.primary_group);
      counts.set(info.primary_group, 0);
    }
    counts.set(info.primary_group, (counts.get(info.primary_group) ?? 0) + ex.sets.length);
  }
  if (order.length === 0) return null;
  if (order.length >= 3) return "Cuerpo completo";
  const sorted = [...order].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
  return sorted.map((g) => GROUP_LABELS[g]).join(" + ");
}

export function moveItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const copy = [...list];
  const [item] = copy.splice(fromIndex, 1);
  if (item === undefined) return list;
  copy.splice(toIndex, 0, item);
  return copy;
}

/** Converts a saved routine into live GymView exercises with its planned loads, reps, RPE and rest. */
export function routineToDraftExercises(
  routine: Routine,
  catalog: ExerciseInfo[],
): DraftExercise[] {
  return routine.exercises.flatMap((item) => {
    const info = catalog.find((c) => c.exercise_id === item.exercise_id);
    if (!info) return [];
    const defaultRest = item.sets.find((s) => s.rest_s != null)?.rest_s ?? DEFAULT_REST_SECONDS;
    return [
      {
        key: crypto.randomUUID(),
        info,
        sets: item.sets.map((s) =>
          newSet({
            weight: String(s.weight_kg),
            reps: String(s.reps),
            isWarmup: false,
            targetRpe: s.target_rpe ?? null,
            restSeconds: s.rest_s ?? null,
          }),
        ),
        restSeconds: defaultRest,
        inSuperset: false,
      },
    ];
  });
}

export function routineMuscleSets(
  routine: Routine,
  catalog: ExerciseInfo[],
): SessionSummaryResult["fractional_sets"] {
  const totals: SessionSummaryResult["fractional_sets"] = {};
  for (const item of routine.exercises) {
    const info = catalog.find((c) => c.exercise_id === item.exercise_id);
    if (!info) continue;
    const n = item.sets.length;
    totals[info.primary_group] = (totals[info.primary_group] ?? 0) + n;
    for (const secondary of info.secondary_groups) {
      totals[secondary] = (totals[secondary] ?? 0) + n * 0.5;
    }
  }
  return totals;
}
