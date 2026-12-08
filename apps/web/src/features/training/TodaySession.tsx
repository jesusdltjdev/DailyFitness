import { useEffect, useState } from "react";
import {
  type ExerciseInfo,
  listExercises,
  type RunStep,
  type StrengthExercise,
  type TrainingSession,
} from "../../api/client";

const STEP_LABEL: Record<RunStep["step_type"], string> = {
  warmup: "Calentamiento",
  work: "Trabajo",
  recovery: "Recuperación",
  steady: "Continuo",
  cooldown: "Vuelta a la calma",
};

const number = (value: number) => value.toLocaleString("es-ES");

function stepSize({ duration_s, distance_m }: RunStep): string {
  if (distance_m !== null) return `${number(distance_m)} m`;
  if (duration_s === null) return "";
  return duration_s % 60 === 0 ? `${duration_s / 60} min` : `${duration_s} s`;
}

interface TodaySessionProps {
  session: TrainingSession;
  onStartStrength: (exercises: StrengthExercise[]) => void;
}

export function TodaySession({ session, onStartStrength }: TodaySessionProps) {
  const [catalog, setCatalog] = useState<ExerciseInfo[]>([]);
  const { run_segments: segments, strength_exercises: strength, mobility_min } = session;

  useEffect(() => {
    listExercises()
      .then((res) => setCatalog(res.data?.exercises ?? []))
      .catch(() => setCatalog([]));
  }, []);

  const nameOf = (id: string) => catalog.find((e) => e.exercise_id === id)?.name ?? id;

  return (
    <section
      aria-labelledby="today-session"
      className="mb-4 rounded-[22px] border border-border-hairline bg-surface-card p-6"
    >
      <h2 id="today-session" className="text-lg font-semibold">
        <span className="block text-xs font-semibold uppercase text-text-secondary">
          Sesión de hoy
        </span>
        {session.title}
      </h2>
      {session.duration_min > 0 && (
        <p className="text-sm text-text-secondary">{session.duration_min} min</p>
      )}

      {segments.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold text-domain-running-ink">Carrera</h3>
          <ol className="mt-2 space-y-2 text-sm">
            {segments.map((segment, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
              <li key={index} className="rounded-2xl bg-surface-subtle p-3">
                {segment.repeat_count > 1 && (
                  <p className="font-semibold">{segment.repeat_count} repeticiones de:</p>
                )}
                <ul>
                  {segment.steps.map((step, stepIndex) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: steps never reorder
                    <li key={stepIndex} className="tabular-nums">
                      {STEP_LABEL[step.step_type]} · {stepSize(step)} · {step.zone.toUpperCase()} ·{" "}
                      {step.hr_min_bpm}–{step.hr_max_bpm} lpm · RPE {step.target_rpe}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}

      {strength.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold text-domain-strength-ink">Fuerza</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {strength.map((exercise) => (
              <li key={exercise.exercise_id} className="rounded-2xl bg-surface-subtle p-3">
                <p className="font-semibold">{nameOf(exercise.exercise_id)}</p>
                <p className="text-text-secondary tabular-nums">
                  {exercise.approach_sets > 0 && `${exercise.approach_sets} de aproximación + `}
                  {exercise.sets} series × {exercise.reps_min}–{exercise.reps_max} reps · RPE{" "}
                  {exercise.target_rpe} · descanso {exercise.rest_s} s ·{" "}
                  {exercise.load_kg === null
                    ? "carga por elegir"
                    : `${number(exercise.load_kg)} kg`}
                </p>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onStartStrength(strength)}
            className="mt-3 rounded-full bg-domain-running-ink px-6 py-2 text-sm font-semibold text-white"
          >
            Empezar
          </button>
        </>
      )}

      {mobility_min > 0 && <p className="mt-4 text-sm">Movilidad: {mobility_min} min</p>}
      {segments.length === 0 && strength.length === 0 && mobility_min === 0 && (
        <p className="mt-4 text-sm text-text-secondary">Hoy toca descansar.</p>
      )}
    </section>
  );
}
