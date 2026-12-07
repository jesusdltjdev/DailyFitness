import type { ExerciseInfo, StrengthExercise } from "../../api/client";
import { newSet } from "./draft";
import type { DraftExercise } from "./session";

/** Approach sets are warm-ups; a load unknown to the plan stays empty. */
export function fromPlan(plan: StrengthExercise[], catalog: ExerciseInfo[]): DraftExercise[] {
  return plan.flatMap((planned) => {
    const info = catalog.find((e) => e.exercise_id === planned.exercise_id);
    if (!info) return [];
    const reps = String(planned.reps_min);
    const weight = planned.load_kg === null ? "" : String(planned.load_kg);
    const approach = Array.from({ length: planned.approach_sets }, () =>
      newSet({ reps, isWarmup: true }),
    );
    const working = Array.from({ length: planned.sets }, () => newSet({ weight, reps }));
    return [
      {
        key: crypto.randomUUID(),
        info,
        sets: [...approach, ...working],
        restSeconds: planned.rest_s,
        inSuperset: false,
      },
    ];
  });
}
