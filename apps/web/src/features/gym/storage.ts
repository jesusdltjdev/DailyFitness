import type { ExerciseInfo } from "../../api/client";
import { newSet } from "./draft";
import type { DraftExercise } from "./session";

/** The session in progress, as kept in the browser: numbers and catalog ids only. */
export interface Draft {
  sessionId: string;
  startedAt: Date;
  exercises: DraftExercise[];
  srpe: number;
  minutes: string;
  restUntil: number;
  fromRoutine?: boolean;
  againstAdvice?: boolean;
}

const keyOf = (userId: string) => `dailyfitness.gym.${userId}`;
const numeric = (value: unknown) =>
  typeof value === "string" && /^\d*([.,]\d*)?$/.test(value) ? value : "";

export function storeDraft(userId: string, draft: Draft | null): void {
  try {
    if (!draft) {
      localStorage.removeItem(keyOf(userId));
      return;
    }
    const stored = {
      ...draft,
      startedAt: draft.startedAt.getTime(),
      exercises: draft.exercises.map((e) => ({
        id: e.info.exercise_id,
        restSeconds: e.restSeconds,
        inSuperset: e.inSuperset,
        sets: e.sets.map(({ weight, reps, isWarmup, isDone, targetRpe, restSeconds }) => ({
          weight: numeric(weight),
          reps: numeric(reps),
          isWarmup,
          isDone,
          targetRpe: targetRpe ?? null,
          restSeconds: restSeconds ?? null,
        })),
      })),
    };
    localStorage.setItem(keyOf(userId), JSON.stringify(stored));
  } catch {
    // Without browser storage the session only lasts until the page is closed.
  }
}

/** Null when there is nothing usable; exercises no longer in the catalog are dropped. */
export function loadDraft(userId: string, catalog: ExerciseInfo[]): Draft | null {
  try {
    const stored = JSON.parse(localStorage.getItem(keyOf(userId)) ?? "null");
    if (!stored) return null;
    const exercises: DraftExercise[] = stored.exercises.flatMap(
      (e: Record<string, unknown> & { sets: Record<string, unknown>[] }) => {
        const info = catalog.find((c) => c.exercise_id === e.id);
        if (!info) return [];
        const sets = e.sets.map((s) => ({
          ...newSet({
            weight: numeric(s.weight),
            reps: numeric(s.reps),
            isWarmup: s.isWarmup === true,
            targetRpe: typeof s.targetRpe === "number" ? s.targetRpe : null,
            restSeconds: typeof s.restSeconds === "number" ? s.restSeconds : null,
          }),
          isDone: s.isDone === true,
        }));
        return [
          {
            key: crypto.randomUUID(),
            info,
            sets,
            restSeconds: Number(e.restSeconds),
            inSuperset: e.inSuperset === true,
          },
        ];
      },
    );
    return {
      sessionId: String(stored.sessionId),
      startedAt: new Date(Number(stored.startedAt)),
      exercises,
      srpe: Number(stored.srpe),
      minutes: numeric(stored.minutes),
      restUntil: Number(stored.restUntil),
      fromRoutine: stored.fromRoutine === true,
      againstAdvice: stored.againstAdvice === true,
    };
  } catch {
    return null;
  }
}
