import type { ExerciseInfo, LoggedSet, StrengthSession } from "../../api/client";

export interface DraftSet {
  key: string;
  weight: string;
  reps: string;
  isWarmup: boolean;
  isDone: boolean;
}

export interface DraftExercise {
  key: string;
  info: ExerciseInfo;
  sets: DraftSet[];
}

/** Sets of this exercise in the most recent session that has it (newest first). */
export function previousSets(sessions: StrengthSession[], exerciseId: string) {
  for (const session of sessions) {
    const sets = session.sets.filter((s) => s.exercise_id === exerciseId);
    if (sets.length > 0) return sets;
  }
  return [];
}

export function toLoggedSet(exerciseId: string, draft: DraftSet): LoggedSet | null {
  const weight = Number(draft.weight.replace(",", "."));
  const reps = Number(draft.reps);
  const isValid =
    draft.weight.trim() !== "" &&
    weight >= 0 &&
    weight <= 600 &&
    Number.isInteger(reps) &&
    reps >= 1 &&
    reps <= 100;
  if (!isValid) return null;
  return {
    exercise_id: exerciseId as LoggedSet["exercise_id"],
    weight_kg: weight,
    reps,
    is_warmup: draft.isWarmup,
  };
}

export function completedSets(exercises: DraftExercise[]): LoggedSet[] {
  return exercises.flatMap((exercise) =>
    exercise.sets.flatMap((set) => {
      const logged = set.isDone ? toLoggedSet(exercise.info.exercise_id, set) : null;
      return logged ? [logged] : [];
    }),
  );
}

/** Working-set tonnage; a pair of dumbbells counts twice. */
export function volumeKg(exercises: DraftExercise[]): number {
  return exercises.reduce((total, exercise) => {
    const hands = exercise.info.load_convention === "per_hand" ? 2 : 1;
    return (
      total +
      completedSets([exercise])
        .filter((s) => !s.is_warmup)
        .reduce((sum, s) => sum + s.weight_kg * s.reps * hands, 0)
    );
  }, 0);
}

/** ISO 8601 with the local offset, so the API files the session under the local day. */
export function localIso(date: Date): string {
  const offset = -date.getTimezoneOffset();
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, "0");
  const local = new Date(date.getTime() + offset * 60_000).toISOString().slice(0, 19);
  return `${local}${offset < 0 ? "-" : "+"}${pad(offset / 60)}:${pad(offset % 60)}`;
}

export function clock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}
