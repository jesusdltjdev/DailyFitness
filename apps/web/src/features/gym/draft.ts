import type { ExerciseInfo, StoredSet } from "../../api/client";
import type { DraftExercise, DraftSet } from "./session";

export const DEFAULT_REST_SECONDS = 90;

export const newSet = (from?: Partial<Omit<DraftSet, "key" | "isDone">>): DraftSet => ({
  key: crypto.randomUUID(),
  weight: from?.weight ?? "",
  reps: from?.reps ?? "",
  isWarmup: from?.isWarmup ?? false,
  isDone: false,
  targetRpe: from?.targetRpe ?? null,
  restSeconds: from?.restSeconds ?? null,
});

/** A new exercise starts with the sets of the last time it was done. */
export function newExercise(info: ExerciseInfo, previous: StoredSet[]): DraftExercise {
  const sets = previous.length
    ? previous.map((s) =>
        newSet({ weight: String(s.weight_kg), reps: String(s.reps), isWarmup: s.is_warmup }),
      )
    : [newSet()];
  return {
    key: crypto.randomUUID(),
    info,
    sets,
    restSeconds: DEFAULT_REST_SECONDS,
    inSuperset: false,
  };
}

/** Done sets stay with the exercise they were done on; only the pending ones are replaced. */
export function replaceExercise(
  exercises: DraftExercise[],
  key: string,
  info: ExerciseInfo,
  previous: StoredSet[],
): DraftExercise[] {
  return exercises.flatMap((exercise) => {
    if (exercise.key !== key) return [exercise];
    const done = exercise.sets.filter((s) => s.isDone);
    const pending = exercise.sets.length - done.length;
    const replacement = newExercise(info, previous);
    if (done.length === 0) {
      return [{ ...replacement, inSuperset: exercise.inSuperset }];
    }
    if (pending === 0) return [exercise, replacement];
    return [
      { ...exercise, sets: done },
      { ...replacement, sets: replacement.sets.slice(0, pending) },
    ];
  });
}

/** In a superset the rest starts after its last exercise. */
export function restsAfter(exercises: DraftExercise[], key: string, setKey?: string): number {
  const index = exercises.findIndex((e) => e.key === key);
  if (exercises[index + 1]?.inSuperset) return 0;
  const exercise = exercises[index];
  const setRest = setKey ? exercise?.sets.find((s) => s.key === setKey)?.restSeconds : undefined;
  return setRest ?? exercise?.restSeconds ?? DEFAULT_REST_SECONDS;
}

/** "Superserie A", "B"… for every exercise that belongs to a chain of two or more. */
export function supersetLabels(exercises: DraftExercise[]): Map<string, string> {
  const labels = new Map<string, string>();
  let letter = 0;
  exercises.forEach((exercise, index) => {
    const previous = exercises[index - 1];
    if (!exercise.inSuperset || !previous) return;
    if (!labels.has(previous.key)) {
      labels.set(previous.key, `Superserie ${String.fromCharCode(65 + letter++)}`);
    }
    labels.set(exercise.key, labels.get(previous.key) as string);
  });
  return labels;
}
