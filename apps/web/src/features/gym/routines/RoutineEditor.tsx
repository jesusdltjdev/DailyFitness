import { useState } from "react";
import type {
  AthleteLevel,
  ExerciseHistoryItem,
  ExerciseInfo,
  ExerciseSuggestion,
  RoutineExercise,
  RoutineRequest,
  RoutineSet,
} from "../../../api/client";
import {
  buildSuggestedExercise,
  createRoutineSetDraft,
  FIXED_ROUTINE_NAMES,
  formatRest,
  GROUP_LABELS,
  LEVEL_LABELS,
  MAX_EXERCISES,
  MAX_SETS,
  moveItem,
  previewAutoBaseName,
  REPS_MAX,
  REPS_MIN,
  REST_OPTIONS,
  type RoutineDraft,
  type RoutineExerciseDraft,
  type RoutineSetDraft,
  RPE_OPTIONS,
  stepReps,
  stepWeight,
  validateRoutineDraft,
  validateRoutineSet,
  WEIGHT_MAX,
  WEIGHT_MIN,
  WEIGHT_STEP,
} from "./model";

const GROUP_FILTERS: Array<{ id: "all" | ExerciseInfo["primary_group"]; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "pecho_hombro", label: GROUP_LABELS.pecho_hombro },
  { id: "espalda", label: GROUP_LABELS.espalda },
  { id: "pierna", label: GROUP_LABELS.pierna },
  { id: "brazos_core", label: GROUP_LABELS.brazos_core },
];

const NUM_FIELD =
  "w-20 rounded-xl border border-border-hairline bg-surface-card px-2 py-1.5 text-center text-sm font-semibold tabular-nums text-text-primary";
const STEP_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-hairline bg-surface-card text-sm font-semibold text-text-primary hover:bg-surface-subtle disabled:opacity-40";
const SELECT_FIELD =
  "rounded-xl border border-border-hairline bg-surface-card px-2.5 py-1.5 text-sm font-medium text-text-primary";

interface RoutineEditorProps {
  initialDraft: RoutineDraft;
  catalog: ExerciseInfo[];
  suggestions: ExerciseSuggestion[];
  strengthLevel: AthleteLevel | null;
  exerciseHistory: ExerciseHistoryItem[];
  isSaving: boolean;
  serverError: string | null;
  onSave: (payload: RoutineRequest) => void;
  onCancel: () => void;
}

export function RoutineEditor({
  initialDraft,
  catalog,
  suggestions,
  strengthLevel,
  exerciseHistory,
  isSaving,
  serverError,
  onSave,
  onCancel,
}: RoutineEditorProps) {
  const [draft, setDraft] = useState<RoutineDraft>(initialDraft);
  const [groupFilter, setGroupFilter] = useState<"all" | ExerciseInfo["primary_group"]>("all");
  const [submittedErrors, setSubmittedErrors] = useState<string[]>([]);

  const isEditing = draft.routineId !== null;
  const autoBase = previewAutoBaseName(draft.exercises, catalog);
  const filteredCatalog =
    groupFilter === "all" ? catalog : catalog.filter((ex) => ex.primary_group === groupFilter);

  const infoOf = (id: string) => catalog.find((e) => e.exercise_id === id);
  const suggestionOf = (id: string) => suggestions.find((s) => s.exercise_id === id);
  const historyOf = (id: string) => exerciseHistory.find((h) => h.exercise_id === id);

  const updateExercises = (change: (list: RoutineExerciseDraft[]) => RoutineExerciseDraft[]) => {
    setSubmittedErrors([]);
    setDraft((prev) => ({ ...prev, exercises: change(prev.exercises) }));
  };

  const addExercise = (rawId: string) => {
    if (!rawId || draft.exercises.length >= MAX_EXERCISES) return;
    const exerciseId = rawId as RoutineExercise["exercise_id"];
    const next = buildSuggestedExercise(
      exerciseId,
      suggestionOf(exerciseId),
      historyOf(exerciseId),
    );
    updateExercises((list) => [...list, next]);
  };

  const updateSet = (
    exerciseKey: string,
    setKey: string,
    changes: Partial<Omit<RoutineSetDraft, "key">>,
  ) => {
    updateExercises((list) =>
      list.map((ex) =>
        ex.key !== exerciseKey
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.key === setKey ? { ...s, ...changes } : s)),
            },
      ),
    );
  };

  const addSet = (exerciseKey: string) => {
    updateExercises((list) =>
      list.map((ex) => {
        if (ex.key !== exerciseKey || ex.sets.length >= MAX_SETS) return ex;
        const last = ex.sets.at(-1);
        return {
          ...ex,
          sets: [
            ...ex.sets,
            createRoutineSetDraft(
              last
                ? {
                    weight: last.weight,
                    reps: last.reps,
                    targetRpe: last.targetRpe,
                    restS: last.restS,
                  }
                : undefined,
            ),
          ],
        };
      }),
    );
  };

  const removeSet = (exerciseKey: string, setKey: string) => {
    updateExercises((list) =>
      list.map((ex) => {
        if (ex.key !== exerciseKey || ex.sets.length <= 1) return ex;
        return { ...ex, sets: ex.sets.filter((s) => s.key !== setKey) };
      }),
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const { payload, errors } = validateRoutineDraft(draft);
    if (!payload) {
      setSubmittedErrors(errors);
      return;
    }
    setSubmittedErrors([]);
    onSave(payload);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={isEditing ? "Editar rutina" : "Nueva rutina"}
      className="rounded-[22px] bg-surface-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            {isEditing ? "Editar rutina" : "Nueva rutina"}
          </h2>
          {strengthLevel && (
            <p className="mt-0.5 text-xs text-text-secondary">
              Sugerencias precargadas para nivel{" "}
              <span className="font-semibold text-domain-strength-ink">
                {LEVEL_LABELS[strengthLevel]}
              </span>{" "}
              (siempre editables).
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="rounded-full bg-surface-subtle px-4 py-2 text-sm font-semibold text-text-primary disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-full bg-domain-running-ink px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {isSaving ? "Guardando…" : "Guardar rutina"}
          </button>
        </div>
      </div>

      {/* Closed name choice: generated automatically from muscle groups or fixed list (RF-05). */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 sm:items-end">
        <label className="block text-sm font-semibold text-text-primary">
          Nombre de la rutina
          <select
            value={draft.fixedName ?? ""}
            onChange={(e) => {
              const value = e.target.value;
              setDraft((prev) => ({
                ...prev,
                fixedName: value ? (value as NonNullable<RoutineRequest["fixed_name"]>) : null,
              }));
            }}
            className="mt-1 block w-full rounded-xl border border-border-hairline bg-surface-subtle px-3 py-2 text-sm font-medium text-text-primary"
          >
            <option value="">Automático según grupos musculares</option>
            {FIXED_ROUTINE_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-text-secondary">
          {draft.fixedName
            ? `Nombre fijo seleccionado: «${draft.fixedName}».`
            : autoBase
              ? `Vista previa: «${autoBase}» + letra automática al guardar.`
              : "El nombre se genera automáticamente según los grupos musculares de tus ejercicios."}
        </p>
      </div>

      {/* Exercises list */}
      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-text-muted">
            Ejercicios ({draft.exercises.length} / {MAX_EXERCISES})
          </h3>
        </div>

        {draft.exercises.length === 0 && (
          <p className="rounded-2xl bg-surface-subtle p-4 text-sm text-text-secondary">
            Elige ejercicios del catálogo para construir tu rutina. Al añadirlos se precargan
            series, repeticiones, RPE y descanso sugeridos.
          </p>
        )}

        {draft.exercises.map((ex, exIndex) => {
          const info = infoOf(ex.exerciseId);
          const suggestion = suggestionOf(ex.exerciseId);
          const exerciseName = info?.name ?? ex.exerciseId;
          const unit = info?.load_convention === "per_hand" ? "kg / mano" : "kg";
          const groupLabel = info ? GROUP_LABELS[info.primary_group] : null;

          return (
            <section
              key={ex.key}
              aria-label={exerciseName}
              className="rounded-2xl border border-border-hairline bg-surface-subtle/60 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-semibold text-text-primary">
                      {exIndex + 1}. {exerciseName}
                    </h4>
                    {groupLabel && (
                      <span className="rounded-full bg-domain-strength/10 px-2.5 py-0.5 text-xs font-semibold text-domain-strength-ink">
                        {groupLabel}
                      </span>
                    )}
                  </div>
                  {suggestion && (
                    <p className="mt-1 text-xs text-text-secondary tabular-nums">
                      Sugerencia: {suggestion.sets} series × {suggestion.reps_min}–
                      {suggestion.reps_max} reps · RPE {suggestion.target_rpe} ·{" "}
                      {formatRest(suggestion.rest_s)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  <button
                    type="button"
                    aria-label={`Subir ejercicio ${exerciseName}`}
                    disabled={exIndex === 0}
                    onClick={() => updateExercises((list) => moveItem(list, exIndex, exIndex - 1))}
                    className="rounded-lg bg-surface-card px-2.5 py-1 text-text-secondary disabled:opacity-40"
                  >
                    Subir
                  </button>
                  <button
                    type="button"
                    aria-label={`Bajar ejercicio ${exerciseName}`}
                    disabled={exIndex === draft.exercises.length - 1}
                    onClick={() => updateExercises((list) => moveItem(list, exIndex, exIndex + 1))}
                    className="rounded-lg bg-surface-card px-2.5 py-1 text-text-secondary disabled:opacity-40"
                  >
                    Bajar
                  </button>
                  <button
                    type="button"
                    aria-label={`Quitar ejercicio ${exerciseName}`}
                    onClick={() =>
                      updateExercises((list) => list.filter((item) => item.key !== ex.key))
                    }
                    className="rounded-lg bg-surface-card px-2.5 py-1 text-macro-protein"
                  >
                    Quitar
                  </button>
                </div>
              </div>

              <ul className="mt-3 space-y-2">
                {ex.sets.map((set, setIndex) => {
                  const setNumber = setIndex + 1;
                  const { error: setError } = validateRoutineSet(set);
                  return (
                    <li key={set.key} className="rounded-xl bg-surface-card p-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="w-12 text-xs font-semibold text-text-muted tabular-nums">
                          Serie {setNumber}
                        </span>

                        {/* Weight stepper + closed numeric input */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Restar 0,5 kg, ${exerciseName}, serie ${setNumber}`}
                            onClick={() =>
                              updateSet(ex.key, set.key, {
                                weight: stepWeight(set.weight, -WEIGHT_STEP),
                              })
                            }
                            className={STEP_BTN}
                          >
                            −
                          </button>
                          <label className="flex items-center gap-1 text-xs text-text-muted">
                            <input
                              type="number"
                              min={WEIGHT_MIN}
                              max={WEIGHT_MAX}
                              step={WEIGHT_STEP}
                              inputMode="decimal"
                              aria-label={`Peso (${unit}), ${exerciseName}, serie ${setNumber}`}
                              value={set.weight}
                              onChange={(e) =>
                                updateSet(ex.key, set.key, { weight: e.target.value })
                              }
                              className={NUM_FIELD}
                            />
                            <span>{unit}</span>
                          </label>
                          <button
                            type="button"
                            aria-label={`Sumar 0,5 kg, ${exerciseName}, serie ${setNumber}`}
                            onClick={() =>
                              updateSet(ex.key, set.key, {
                                weight: stepWeight(set.weight, WEIGHT_STEP),
                              })
                            }
                            className={STEP_BTN}
                          >
                            +
                          </button>
                        </div>

                        {/* Reps stepper + closed numeric input */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Restar 1 repetición, ${exerciseName}, serie ${setNumber}`}
                            onClick={() =>
                              updateSet(ex.key, set.key, { reps: stepReps(set.reps, -1) })
                            }
                            className={STEP_BTN}
                          >
                            −
                          </button>
                          <label className="flex items-center gap-1 text-xs text-text-muted">
                            <input
                              type="number"
                              min={REPS_MIN}
                              max={REPS_MAX}
                              step={1}
                              inputMode="numeric"
                              aria-label={`Repeticiones, ${exerciseName}, serie ${setNumber}`}
                              value={set.reps}
                              onChange={(e) => updateSet(ex.key, set.key, { reps: e.target.value })}
                              className={NUM_FIELD}
                            />
                            <span>reps</span>
                          </label>
                          <button
                            type="button"
                            aria-label={`Sumar 1 repetición, ${exerciseName}, serie ${setNumber}`}
                            onClick={() =>
                              updateSet(ex.key, set.key, { reps: stepReps(set.reps, 1) })
                            }
                            className={STEP_BTN}
                          >
                            +
                          </button>
                        </div>

                        {/* Optional RPE select */}
                        <label className="flex items-center gap-1.5 text-xs text-text-muted">
                          <span>RPE</span>
                          <select
                            aria-label={`RPE objetivo, ${exerciseName}, serie ${setNumber}`}
                            value={set.targetRpe ?? ""}
                            onChange={(e) => {
                              const raw = e.target.value;
                              updateSet(ex.key, set.key, {
                                targetRpe: raw
                                  ? (Number(raw) as NonNullable<RoutineSet["target_rpe"]>)
                                  : null,
                              });
                            }}
                            className={SELECT_FIELD}
                          >
                            <option value="">Opcional</option>
                            {RPE_OPTIONS.map((rpe) => (
                              <option key={rpe} value={rpe}>
                                {rpe}
                              </option>
                            ))}
                          </select>
                        </label>

                        {/* Optional rest select */}
                        <label className="flex items-center gap-1.5 text-xs text-text-muted">
                          <span>Descanso</span>
                          <select
                            aria-label={`Descanso, ${exerciseName}, serie ${setNumber}`}
                            value={set.restS ?? ""}
                            onChange={(e) => {
                              const raw = e.target.value;
                              updateSet(ex.key, set.key, {
                                restS: raw
                                  ? (Number(raw) as NonNullable<RoutineSet["rest_s"]>)
                                  : null,
                              });
                            }}
                            className={SELECT_FIELD}
                          >
                            <option value="">Opcional</option>
                            {REST_OPTIONS.map((sec) => (
                              <option key={sec} value={sec}>
                                {formatRest(sec)}
                              </option>
                            ))}
                          </select>
                        </label>

                        <button
                          type="button"
                          aria-label={`Quitar serie ${setNumber} de ${exerciseName}`}
                          disabled={ex.sets.length <= 1}
                          onClick={() => removeSet(ex.key, set.key)}
                          className="ml-auto rounded-lg px-2.5 py-1 text-xs font-semibold text-macro-protein disabled:opacity-35"
                        >
                          Quitar serie
                        </button>
                      </div>

                      {setError && (
                        <p className="mt-1.5 text-xs font-medium text-macro-protein">{setError}</p>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-3 flex items-center justify-between">
                <button
                  type="button"
                  disabled={ex.sets.length >= MAX_SETS}
                  onClick={() => addSet(ex.key)}
                  className="text-sm font-semibold text-domain-running-ink disabled:opacity-40"
                >
                  + Añadir serie
                </button>
                <span className="text-xs text-text-muted tabular-nums">
                  {ex.sets.length} / {MAX_SETS} series
                </span>
              </div>
            </section>
          );
        })}
      </div>

      {/* Closed exercise picker (no free text) */}
      <div className="mt-6 rounded-2xl border border-border-hairline bg-surface-subtle/60 p-4">
        <p className="text-sm font-semibold text-text-primary">Añadir ejercicio del catálogo</p>
        <fieldset className="mt-2 flex flex-wrap gap-1.5">
          <legend className="sr-only">Filtrar por grupo muscular</legend>
          {GROUP_FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={groupFilter === id}
              onClick={() => setGroupFilter(id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                groupFilter === id
                  ? "bg-domain-strength-ink text-white"
                  : "bg-surface-card text-text-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </fieldset>

        <label className="mt-3 block text-xs font-semibold text-text-secondary">
          Ejercicio
          <select
            aria-label="Añadir ejercicio a la rutina"
            value=""
            disabled={draft.exercises.length >= MAX_EXERCISES}
            onChange={(e) => addExercise(e.target.value)}
            className="mt-1 block w-full rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-sm font-medium text-text-primary disabled:opacity-40"
          >
            <option value="">
              {draft.exercises.length >= MAX_EXERCISES
                ? `Límite de ${MAX_EXERCISES} ejercicios alcanzado`
                : "Selecciona un ejercicio…"}
            </option>
            {filteredCatalog.map((ex) => (
              <option key={ex.exercise_id} value={ex.exercise_id}>
                {ex.name} ({GROUP_LABELS[ex.primary_group]})
              </option>
            ))}
          </select>
        </label>
      </div>

      {(submittedErrors.length > 0 || serverError) && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-macro-protein/30 bg-macro-protein/10 p-4 text-sm text-macro-protein"
        >
          {serverError && <p className="font-semibold">{serverError}</p>}
          {submittedErrors.length > 0 && (
            <ul className="list-disc space-y-1 pl-5">
              {submittedErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
