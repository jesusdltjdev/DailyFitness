import { useEffect, useState } from "react";
import { MUSCLE_GROUP_LABELS } from "../briefing/briefingModel";
import type { EquipmentTag, GymExercise, GymRoutine, GymSessionLogPayload } from "../types";
import { useModalA11y } from "../useModalA11y";
import { RoutinePickerSheet } from "./RoutinePickerSheet";
import { ChevronRightIcon, formatDecimalEs, formatNumberEs } from "./tabShared";

interface LiveSetRow {
  id: string;
  weightKg: number;
  reps: number;
  completed: boolean;
}

interface LiveExerciseState {
  exercise: GymExercise;
  sets: LiveSetRow[];
}

interface LiveGymViewProps {
  routine: GymRoutine;
  savedRoutines: GymRoutine[];
  onSelectRoutine: (routineId: string) => void;
  onBack: () => void;
  onFinish: (payload: GymSessionLogPayload) => void;
}

const SRPE_OPTIONS: ReadonlyArray<{ value: 6 | 7 | 8 | 9 | 10; label: string }> = [
  { value: 6, label: "Moderado" },
  { value: 7, label: "Duro controlado" },
  { value: 8, label: "Muy exigente" },
  { value: 9, label: "Casi al límite" },
  { value: 10, label: "Máximo" },
];

function getDefaultWeight(equipment: EquipmentTag): number {
  switch (equipment) {
    case "barbell":
      return 80;
    case "dumbbell":
      return 28;
    case "cable":
      return 55;
    case "machine":
      return 60;
    case "kettlebell":
      return 20;
    case "bodyweight":
      return 0;
  }
}

function parseTargetReps(repsLabel: string): number {
  const match = /\d+/.exec(repsLabel);
  if (!match) return 10;
  return Math.max(1, Number(match[0]));
}

function buildLiveExercises(routine: GymRoutine): LiveExerciseState[] {
  return routine.exercises.map((exercise) => {
    const baseKg = getDefaultWeight(exercise.equipment);
    const baseReps = parseTargetReps(exercise.reps);
    const sets: LiveSetRow[] = Array.from({ length: exercise.sets }, (_, index) => ({
      id: `${exercise.id}-set-${index + 1}`,
      weightKg: baseKg,
      reps: baseReps,
      completed: false,
    }));
    return { exercise, sets };
  });
}

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function LiveGymView({
  routine,
  savedRoutines,
  onSelectRoutine,
  onBack,
  onFinish,
}: LiveGymViewProps) {
  const [liveExercises, setLiveExercises] = useState<LiveExerciseState[]>(() =>
    buildLiveExercises(routine),
  );
  const [restSeconds, setRestSeconds] = useState(88);
  const [restTargetSeconds, setRestTargetSeconds] = useState(120);
  const [restPaused, setRestPaused] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const finishDialogRef = useModalA11y<HTMLDivElement>(() => setFinishOpen(false), finishOpen);
  const [selectedSrpe, setSelectedSrpe] = useState<6 | 7 | 8 | 9 | 10>(7);

  // Sync exercises when switching routines inside Live Gym.
  useEffect(() => {
    setLiveExercises(buildLiveExercises(routine));
    setRestSeconds(88);
    setRestTargetSeconds(120);
    setRestPaused(true);
  }, [routine]);

  useEffect(() => {
    if (restPaused || restSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRestSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restPaused, restSeconds]);

  const totalSets = liveExercises.reduce((acc, item) => acc + item.sets.length, 0);
  const completedSets = liveExercises.reduce(
    (acc, item) => acc + item.sets.filter((s) => s.completed).length,
    0,
  );
  const completedVolumeKg = liveExercises.reduce(
    (acc, item) =>
      acc +
      item.sets
        .filter((s) => s.completed)
        .reduce((sum, row) => sum + Math.max(row.weightKg, 1) * row.reps, 0),
    0,
  );
  const fallbackPlannedVolume = liveExercises.reduce(
    (acc, item) =>
      acc + item.sets.reduce((sum, row) => sum + Math.max(row.weightKg, 1) * row.reps, 0),
    0,
  );
  const loggedVolumeKg = completedSets > 0 ? completedVolumeKg : fallbackPlannedVolume;

  const updateSet = (
    exerciseId: string,
    setId: string,
    updater: (row: LiveSetRow) => LiveSetRow,
  ) => {
    setLiveExercises((prev) =>
      prev.map((item) => {
        if (item.exercise.id !== exerciseId) return item;
        return {
          ...item,
          sets: item.sets.map((row) => (row.id === setId ? updater(row) : row)),
        };
      }),
    );
  };

  const toggleSetCompleted = (exercise: GymExercise, setId: string) => {
    // Read the current value from the rendered state: a flag set inside the updater below
    // would still be false when the code after it runs (React runs updaters later).
    const currentRow = liveExercises
      .find((item) => item.exercise.id === exercise.id)
      ?.sets.find((row) => row.id === setId);
    const becameCompleted = currentRow !== undefined && !currentRow.completed;
    setLiveExercises((prev) =>
      prev.map((item) => {
        if (item.exercise.id !== exercise.id) return item;
        return {
          ...item,
          sets: item.sets.map((row) =>
            row.id === setId ? { ...row, completed: !row.completed } : row,
          ),
        };
      }),
    );
    if (becameCompleted) {
      // Completing a set restarts the rest at the full recovery time of that exercise.
      setRestTargetSeconds(exercise.restSec);
      setRestSeconds(exercise.restSec);
      setRestPaused(false);
    }
  };

  const addSet = (exerciseId: string) => {
    setLiveExercises((prev) =>
      prev.map((item) => {
        if (item.exercise.id !== exerciseId) return item;
        const last = item.sets[item.sets.length - 1];
        const nextIndex = item.sets.length + 1;
        return {
          ...item,
          sets: [
            ...item.sets,
            {
              id: `${exerciseId}-set-${nextIndex}-${Date.now()}`,
              weightKg: last?.weightKg ?? getDefaultWeight(item.exercise.equipment),
              reps: last?.reps ?? parseTargetReps(item.exercise.reps),
              completed: false,
            },
          ],
        };
      }),
    );
  };

  const adjustRest = (delta: number) => {
    setRestSeconds((prev) => Math.max(0, Math.min(300, prev + delta)));
  };

  const restProgressPct =
    restTargetSeconds > 0 ? Math.min(100, (restSeconds / restTargetSeconds) * 100) : 0;

  return (
    <div className="space-y-3" data-testid="live-gym-view">
      {/* Header */}
      <header className="space-y-2 pt-0.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="hit-area relative text-[12.5px] font-semibold text-domain-running-ink hover:underline"
          >
            ‹ Volver
          </button>
          <button
            type="button"
            onClick={() => setFinishOpen(true)}
            className="hit-area relative rounded-full bg-macro-carbs px-4 py-1.5 text-[12.5px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-macro-carbs"
          >
            Finalizar
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-[21px] font-bold leading-tight tracking-tight text-text-primary">
              {routine.name}
            </h1>
            <div className="mt-1 flex items-center gap-2">
              <span className="tabular-nums text-[12.5px] font-bold text-domain-running-ink">
                24:18
              </span>
              <span className="text-text-muted" aria-hidden="true">
                ·
              </span>
              <span
                data-testid="live-gym-progress"
                className="tabular-nums text-[12.5px] font-semibold text-text-secondary"
              >
                {completedSets}/{totalSets} series
              </span>
              <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[10px] font-bold tracking-wide text-domain-strength-ink">
                FUERZA
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Routine switcher bar directly below header */}
      <div className="flex items-center justify-between gap-2 rounded-[14px] border border-border-hairline bg-surface-card px-3.5 py-2.5">
        <span className="text-[12px] font-medium text-text-secondary">Rutina de tu plan</span>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="hit-area relative inline-flex items-center gap-0.5 text-[12px] font-semibold text-domain-running-ink hover:underline"
        >
          <span>Elegir otra rutina</span>
          <ChevronRightIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Interactive rest timer pill */}
      <section
        aria-label="Temporizador de descanso"
        className="rounded-[18px] bg-[#EAF3FF] p-3 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="tabular-nums text-[13px] font-bold text-domain-running-ink">
              Descanso · {formatTimer(restSeconds)}
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#CFE2FF]">
              <div
                className="h-full rounded-full bg-domain-running-ink transition-all"
                style={{ width: `${restProgressPct}%` }}
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => adjustRest(-15)}
              className="hit-area tabular-nums relative min-w-11 rounded-full bg-surface-card px-2 py-1 text-[11px] font-semibold text-domain-running-ink shadow-[0_1px_2px_rgba(28,28,30,0.06)]"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={() => adjustRest(15)}
              className="hit-area tabular-nums relative min-w-11 rounded-full bg-surface-card px-2 py-1 text-[11px] font-semibold text-domain-running-ink shadow-[0_1px_2px_rgba(28,28,30,0.06)]"
            >
              +15s
            </button>
            <button
              type="button"
              aria-label={restPaused ? "Iniciar descanso" : "Pausar descanso"}
              onClick={() => setRestPaused((prev) => !prev)}
              className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-card text-domain-running-ink shadow-[0_1px_2px_rgba(28,28,30,0.06)]"
            >
              {restPaused ? (
                <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M3 2L10 6L3 10V2Z" fill="currentColor" />
                </svg>
              ) : (
                <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <rect x="2.5" y="2" width="2.4" height="8" rx="0.8" fill="currentColor" />
                  <rect x="7.1" y="2" width="2.4" height="8" rx="0.8" fill="currentColor" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setRestSeconds(0);
                setRestPaused(true);
              }}
              className="hit-area relative min-w-11 rounded-full bg-domain-running-ink px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              Saltar
            </button>
          </div>
        </div>
      </section>

      {/* Exercise set cards */}
      <div className="space-y-3">
        {liveExercises.map(({ exercise, sets }) => {
          const firstPendingIdx = sets.findIndex((s) => !s.completed);
          return (
            <section
              key={exercise.id}
              className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5 space-y-2.5"
            >
              <div>
                <h2 className="text-[14.5px] font-bold text-text-primary">{exercise.name}</h2>
                <p className="text-[11px] text-text-secondary">
                  {MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · Objetivo {exercise.reps} · Descanso{" "}
                  {exercise.restSec}s
                </p>
              </div>

              <div className="grid grid-cols-[34px_1fr_1fr_34px] items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wide text-text-muted">
                <span>Serie</span>
                <span className="text-center">KG</span>
                <span className="text-center">REPS</span>
                <span className="text-center">OK</span>
              </div>

              <div className="space-y-1.5">
                {sets.map((row, index) => {
                  const setNum = index + 1;
                  const isActiveRow = !row.completed && index === firstPendingIdx;
                  const rowStyle = row.completed
                    ? "border-transparent bg-[#E9F8EE]"
                    : isActiveRow
                      ? "border-domain-running-ink bg-[#EAF3FF]/65"
                      : "border-transparent bg-surface-subtle/75";

                  return (
                    <div
                      key={row.id}
                      className={`grid min-h-11 grid-cols-[34px_1fr_1fr_34px] items-center gap-1.5 rounded-[14px] border px-1.5 py-1.5 ${rowStyle}`}
                    >
                      <span className="tabular-nums flex h-7 w-7 items-center justify-center rounded-[9px] bg-surface-card text-[11.5px] font-bold text-text-primary">
                        {setNum}
                      </span>

                      {/* Closed KG stepper */}
                      <div className="flex items-center justify-between rounded-[10px] bg-surface-card px-1 py-0.5">
                        <button
                          type="button"
                          aria-label={`Restar peso serie ${setNum} de ${exercise.name}`}
                          onClick={() =>
                            updateSet(exercise.id, row.id, (r) => ({
                              ...r,
                              weightKg: Math.max(0, r.weightKg - 2.5),
                            }))
                          }
                          className="hit-area relative flex h-6 w-6 items-center justify-center rounded-[7px] text-[13px] font-bold text-text-secondary hover:bg-surface-subtle"
                        >
                          −
                        </button>
                        <span className="tabular-nums text-[12px] font-bold text-text-primary">
                          {formatDecimalEs(row.weightKg)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Sumar peso serie ${setNum} de ${exercise.name}`}
                          onClick={() =>
                            updateSet(exercise.id, row.id, (r) => ({
                              ...r,
                              weightKg: Math.min(500, r.weightKg + 2.5),
                            }))
                          }
                          className="hit-area relative flex h-6 w-6 items-center justify-center rounded-[7px] text-[13px] font-bold text-text-secondary hover:bg-surface-subtle"
                        >
                          +
                        </button>
                      </div>

                      {/* Closed REPS stepper */}
                      <div className="flex items-center justify-between rounded-[10px] bg-surface-card px-1 py-0.5">
                        <button
                          type="button"
                          aria-label={`Restar repeticiones serie ${setNum} de ${exercise.name}`}
                          onClick={() =>
                            updateSet(exercise.id, row.id, (r) => ({
                              ...r,
                              reps: Math.max(1, r.reps - 1),
                            }))
                          }
                          className="hit-area relative flex h-6 w-6 items-center justify-center rounded-[7px] text-[13px] font-bold text-text-secondary hover:bg-surface-subtle"
                        >
                          −
                        </button>
                        <span className="tabular-nums text-[12px] font-bold text-text-primary">
                          {row.reps}
                        </span>
                        <button
                          type="button"
                          aria-label={`Sumar repeticiones serie ${setNum} de ${exercise.name}`}
                          onClick={() =>
                            updateSet(exercise.id, row.id, (r) => ({
                              ...r,
                              reps: Math.min(50, r.reps + 1),
                            }))
                          }
                          className="hit-area relative flex h-6 w-6 items-center justify-center rounded-[7px] text-[13px] font-bold text-text-secondary hover:bg-surface-subtle"
                        >
                          +
                        </button>
                      </div>

                      {/* Checkmark toggle */}
                      <button
                        type="button"
                        aria-pressed={row.completed}
                        aria-label={`Completar serie ${setNum} de ${exercise.name}`}
                        onClick={() => toggleSetCompleted(exercise, row.id)}
                        className={`hit-area relative flex h-7 w-7 items-center justify-center rounded-[9px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-domain-running-ink ${
                          row.completed
                            ? "bg-domain-nutrition text-white"
                            : isActiveRow
                              ? "border-[1.5px] border-domain-running-ink bg-surface-card text-transparent"
                              : "bg-border-hairline text-transparent"
                        }`}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 14 14"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M3 7.3L5.7 10L11 4.2"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => addSet(exercise.id)}
                className="min-h-11 w-full rounded-[12px] bg-surface-subtle py-2 text-[12px] font-semibold text-domain-running-ink transition-colors hover:bg-border-hairline/70"
              >
                + Añadir serie
              </button>
            </section>
          );
        })}
      </div>

      {/* Structural footer note matching Tab_03b_Modo_Gimnasio_En_Vivo.png */}
      <div className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold text-text-primary">+ Añadir ejercicio</span>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="hit-area relative text-[12.5px] font-semibold text-[#005EC4] hover:underline"
          >
            Reordenar
          </button>
        </div>
        <p className="mt-1 text-[11px] text-text-muted">
          Los cambios estructurales se preguntan al finalizar
        </p>
      </div>

      {/* Routine Picker Modal inside Live Gym */}
      {pickerOpen && (
        <RoutinePickerSheet
          routines={savedRoutines}
          activeRoutineId={routine.id}
          onSelect={onSelectRoutine}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {/* Finish session closed sRPE (6-10) modal */}
      {finishOpen && (
        <div
          ref={finishDialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Finalizar entrenamiento"
          className="absolute inset-0 z-40 flex items-end bg-text-primary/40 p-2.5"
        >
          <div className="max-h-[90%] w-full space-y-3.5 overflow-y-auto overscroll-contain rounded-[28px] border border-border-hairline bg-surface-card p-4 shadow-[0_16px_40px_rgba(28,28,30,0.22)]">
            <div className="mx-auto h-1 w-9 rounded-full bg-border-hairline" aria-hidden="true" />

            <div>
              <h2 className="text-[16px] font-bold text-text-primary">Finalizar entrenamiento</h2>
              <p className="mt-0.5 text-[12px] text-text-secondary">
                {routine.name} · {completedSets}/{totalSets} series ·{" "}
                {formatNumberEs(Math.round(loggedVolumeKg))} kg
              </p>
            </div>

            <div>
              <p className="text-[12px] font-bold text-text-primary">
                Esfuerzo percibido de la sesión (sRPE)
              </p>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {SRPE_OPTIONS.map((opt) => {
                  const selected = selectedSrpe === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedSrpe(opt.value)}
                      className={`tabular-nums rounded-[14px] py-2.5 text-[14px] font-bold transition-colors ${
                        selected
                          ? "bg-domain-running-ink text-white"
                          : "bg-surface-subtle text-text-primary hover:bg-border-hairline/70"
                      }`}
                    >
                      {opt.value}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-center text-[11.5px] font-medium text-text-secondary">
                sRPE {selectedSrpe} ·{" "}
                {SRPE_OPTIONS.find((opt) => opt.value === selectedSrpe)?.label}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFinishOpen(false)}
                className="rounded-[14px] bg-surface-subtle py-2.5 text-[12.5px] font-semibold text-text-primary"
              >
                Seguir entrenando
              </button>
              <button
                type="button"
                onClick={() => {
                  onFinish({
                    routineId: routine.id,
                    routineName: routine.name,
                    completedSets,
                    totalSets,
                    volumeKg: Math.round(loggedVolumeKg),
                    durationMin: routine.durationMin,
                    srpe: selectedSrpe,
                  });
                  setFinishOpen(false);
                }}
                className="rounded-[14px] bg-macro-carbs py-2.5 text-[12.5px] font-bold text-white"
              >
                Guardar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
