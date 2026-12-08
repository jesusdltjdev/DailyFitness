import { useCallback, useEffect, useState } from "react";
import {
  createRoutine,
  deleteRoutine,
  type ExerciseHistoryItem,
  type ExerciseInfo,
  listRoutineSuggestions,
  listRoutines,
  type Routine,
  type RoutineRequest,
  type RoutineStart,
  type RoutineSuggestions,
  reorderRoutines,
  startRoutine,
  updateRoutine,
} from "../../../api/client";
import { MuscleMap } from "../MuscleMap";
import {
  draftFromRoutine,
  emptyRoutineDraft,
  formatRest,
  formatWeight,
  MAX_ROUTINES,
  moveItem,
  type RoutineDraft,
  routineMuscleSets,
} from "./model";
import { DeleteRoutineDialog, RestVetoDialog } from "./RoutineDialogs";
import { RoutineEditor } from "./RoutineEditor";

export const DEMO_ROUTINES_NOTICE =
  "Perfil Demo de solo lectura: puedes empezar estas rutinas de ejemplo, pero no crear, editar ni ordenar rutinas.";

interface RoutinesPanelProps {
  userId: string;
  isDemo: boolean;
  isVisible: boolean;
  catalog: ExerciseInfo[];
  exerciseHistory: ExerciseHistoryItem[];
  onStartRoutine: (start: RoutineStart) => void;
}

function keyedExercises(exercises: Routine["exercises"]) {
  const seen = new Map<string, number>();
  return exercises.map((ex, position) => {
    const count = (seen.get(ex.exercise_id) ?? 0) + 1;
    seen.set(ex.exercise_id, count);
    return { ex, position: position + 1, itemKey: `${ex.exercise_id}#${count}` };
  });
}

function setsSummary(routineExercise: Routine["exercises"][number]): string {
  const { sets } = routineExercise;
  const first = sets[0];
  if (!first) return "";
  const allUniform = sets.every(
    (s) =>
      s.weight_kg === first.weight_kg &&
      s.reps === first.reps &&
      s.target_rpe === first.target_rpe &&
      s.rest_s === first.rest_s,
  );
  if (allUniform) {
    const parts = [
      `${sets.length} × ${formatWeight(first.weight_kg)} × ${first.reps} reps`,
      first.target_rpe != null ? `RPE ${first.target_rpe}` : null,
      first.rest_s != null ? formatRest(first.rest_s) : null,
    ].filter(Boolean);
    return parts.join(" · ");
  }
  return sets.map((s) => `${formatWeight(s.weight_kg)} × ${s.reps}`).join(", ");
}

export function RoutinesPanel({
  userId,
  isDemo,
  isVisible,
  catalog,
  exerciseHistory,
  onStartRoutine,
}: RoutinesPanelProps) {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [suggestions, setSuggestions] = useState<RoutineSuggestions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [editorDraft, setEditorDraft] = useState<RoutineDraft | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const [isReordering, setIsReordering] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Routine | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [startingId, setStartingId] = useState<string | null>(null);
  const [vetoPending, setVetoPending] = useState<RoutineStart | null>(null);

  const fetchAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [routinesRes, suggestionsRes] = await Promise.all([
        listRoutines({ path: { user_id: userId } }),
        listRoutineSuggestions({ path: { user_id: userId } }).catch(() => null),
      ]);
      if (routinesRes.data) {
        setRoutines(routinesRes.data.routines);
      } else {
        setLoadError("No se pudieron cargar tus rutinas.");
      }
      if (suggestionsRes?.data) {
        setSuggestions(suggestionsRes.data);
      }
    } catch {
      setLoadError("No se pudieron cargar tus rutinas.");
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (isVisible) void fetchAll();
  }, [isVisible, fetchAll]);

  const nameOf = (exerciseId: string) =>
    catalog.find((ex) => ex.exercise_id === exerciseId)?.name ?? exerciseId;

  const handleSave = async (payload: RoutineRequest) => {
    if (isDemo || !editorDraft) return;
    setIsSaving(true);
    setEditorError(null);
    setStatusMessage(null);
    try {
      const res = editorDraft.routineId
        ? await updateRoutine({
            path: { user_id: userId, routine_id: editorDraft.routineId },
            body: payload,
          })
        : await createRoutine({
            path: { user_id: userId },
            body: payload,
          });
      if (res.data) {
        await fetchAll();
        setEditorDraft(null);
        setStatusMessage(
          editorDraft.routineId
            ? `Rutina «${res.data.name}» actualizada.`
            : `Rutina «${res.data.name}» creada.`,
        );
      } else if (res.response?.status === 409) {
        setEditorError(`Has alcanzado el límite máximo de ${MAX_ROUTINES} rutinas.`);
      } else if (res.response?.status === 403) {
        setEditorError("Este perfil es de solo lectura.");
      } else {
        setEditorError("No se pudo guardar la rutina. Revisa los valores e inténtalo de nuevo.");
      }
    } catch {
      setEditorError("No se pudo guardar la rutina. Inténtalo de nuevo.");
    } finally {
      setIsSaving(false);
    }
  };

  const applyOrder = async (nextOrder: Routine[]) => {
    if (isDemo || isReordering) return;
    const previous = routines;
    setRoutines(nextOrder);
    setIsReordering(true);
    setStatusMessage(null);
    try {
      const res = await reorderRoutines({
        path: { user_id: userId },
        body: { routine_ids: nextOrder.map((r) => r.routine_id) },
      });
      if (res.data) {
        setRoutines(res.data.routines);
        setStatusMessage("Orden de rutinas guardado.");
      } else {
        setRoutines(previous);
        if (res.response?.status === 409) {
          setStatusMessage("La lista de rutinas cambió; se ha actualizado.");
          await fetchAll();
        } else {
          setStatusMessage("No se pudo guardar el nuevo orden.");
        }
      }
    } catch {
      setRoutines(previous);
      setStatusMessage("No se pudo guardar el nuevo orden.");
    } finally {
      setIsReordering(false);
    }
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= routines.length) return;
    void applyOrder(moveItem(routines, index, targetIndex));
  };

  const handleDrop = (targetRoutineId: string) => {
    if (!draggedId || draggedId === targetRoutineId || isDemo) {
      setDraggedId(null);
      return;
    }
    const fromIndex = routines.findIndex((r) => r.routine_id === draggedId);
    const toIndex = routines.findIndex((r) => r.routine_id === targetRoutineId);
    setDraggedId(null);
    if (fromIndex === -1 || toIndex === -1) return;
    void applyOrder(moveItem(routines, fromIndex, toIndex));
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDemo) return;
    setIsDeleting(true);
    setStatusMessage(null);
    try {
      const res = await deleteRoutine({
        path: { user_id: userId, routine_id: deleteTarget.routine_id },
      });
      if (res.response?.ok) {
        const deletedName = deleteTarget.name;
        setDeleteTarget(null);
        await fetchAll();
        setStatusMessage(`Rutina «${deletedName}» eliminada.`);
      } else {
        setStatusMessage("No se pudo eliminar la rutina.");
      }
    } catch {
      setStatusMessage("No se pudo eliminar la rutina.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleStartClick = async (routine: Routine) => {
    setStartingId(routine.routine_id);
    setStatusMessage(null);
    try {
      const res = await startRoutine({
        path: { user_id: userId, routine_id: routine.routine_id },
      });
      if (!res.data) {
        setStatusMessage("No se pudo iniciar la rutina.");
        return;
      }
      if (res.data.against_advice) {
        setVetoPending(res.data);
      } else {
        onStartRoutine(res.data);
      }
    } catch {
      setStatusMessage("No se pudo iniciar la rutina.");
    } finally {
      setStartingId(null);
    }
  };

  if (editorDraft && !isDemo) {
    return (
      <RoutineEditor
        initialDraft={editorDraft}
        catalog={catalog}
        suggestions={suggestions?.suggestions ?? []}
        strengthLevel={suggestions?.strength_level ?? null}
        exerciseHistory={exerciseHistory}
        isSaving={isSaving}
        serverError={editorError}
        onSave={(payload) => void handleSave(payload)}
        onCancel={() => {
          setEditorDraft(null);
          setEditorError(null);
        }}
      />
    );
  }

  const atLimit = routines.length >= MAX_ROUTINES;

  return (
    <section aria-label="Mis rutinas" className="space-y-5">
      <div className="rounded-[22px] bg-surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Mis rutinas</h2>
            <p className="text-sm text-text-secondary tabular-nums">
              {routines.length} / {MAX_ROUTINES} rutinas guardadas
            </p>
          </div>
          {!isDemo && (
            <button
              type="button"
              disabled={atLimit}
              onClick={() => {
                setEditorError(null);
                setEditorDraft(emptyRoutineDraft());
              }}
              className="rounded-full bg-domain-running-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              + Nueva rutina
            </button>
          )}
        </div>

        {isDemo && (
          <p className="mt-3 rounded-2xl bg-surface-subtle px-4 py-3 text-sm text-text-secondary">
            {DEMO_ROUTINES_NOTICE}
          </p>
        )}

        {!isDemo && atLimit && (
          <p className="mt-3 text-xs font-medium text-domain-strength-ink">
            Has alcanzado el límite de {MAX_ROUTINES} rutinas. Edita o elimina una para crear otra.
          </p>
        )}

        {statusMessage && (
          <p role="status" className="mt-3 text-sm font-medium text-text-secondary">
            {statusMessage}
          </p>
        )}

        {loadError && (
          <p role="alert" className="mt-4 text-sm font-medium text-macro-protein">
            {loadError}
          </p>
        )}

        {isLoading && <p className="mt-4 text-sm text-text-secondary">Cargando tus rutinas…</p>}

        {!isLoading && !loadError && routines.length === 0 && (
          <div className="mt-5 rounded-2xl bg-surface-subtle p-6 text-center">
            <p className="text-sm font-semibold text-text-primary">
              Todavía no tienes rutinas guardadas.
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              Crea una rutina con tus ejercicios y series habituales para empezarla en un clic.
            </p>
          </div>
        )}

        {!isLoading && routines.length > 0 && (
          <ul className="mt-5 space-y-4">
            {routines.map((routine, index) => {
              const totalSets = routine.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
              const muscleSets = routineMuscleSets(routine, catalog);
              const isStarting = startingId === routine.routine_id;
              const canDrag = !isDemo && routines.length > 1 && !isReordering;

              return (
                <li
                  key={routine.routine_id}
                  draggable={canDrag}
                  onDragStart={() => setDraggedId(routine.routine_id)}
                  onDragOver={(e) => {
                    if (canDrag) e.preventDefault();
                  }}
                  onDrop={() => handleDrop(routine.routine_id)}
                  onDragEnd={() => setDraggedId(null)}
                  className={`rounded-2xl border border-border-hairline bg-surface-subtle/60 p-5 transition-opacity ${
                    draggedId === routine.routine_id ? "opacity-60" : ""
                  }`}
                >
                  <div className="grid gap-5 lg:grid-cols-[1fr_13rem] lg:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-text-primary">
                          {routine.name}
                        </h3>
                        <span className="rounded-full bg-domain-strength/10 px-2.5 py-0.5 text-xs font-semibold text-domain-strength-ink tabular-nums">
                          {routine.exercises.length}{" "}
                          {routine.exercises.length === 1 ? "ejercicio" : "ejercicios"} ·{" "}
                          {totalSets} {totalSets === 1 ? "serie" : "series"}
                        </span>
                      </div>

                      <ul className="mt-3 space-y-1.5">
                        {keyedExercises(routine.exercises).map(({ ex, position, itemKey }) => (
                          <li
                            key={`${routine.routine_id}-${itemKey}`}
                            className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-surface-card px-3.5 py-2 text-sm"
                          >
                            <span className="font-semibold text-text-primary">
                              {position}. {nameOf(ex.exercise_id)}
                            </span>
                            <span className="text-xs text-text-secondary tabular-nums">
                              {setsSummary(ex)}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isStarting}
                          onClick={() => void handleStartClick(routine)}
                          className="rounded-full bg-domain-running-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                        >
                          {isStarting ? "Comprobando…" : "Empezar rutina"}
                        </button>

                        {!isDemo && (
                          <>
                            <button
                              type="button"
                              aria-label={`Editar ${routine.name}`}
                              onClick={() => {
                                setEditorError(null);
                                setEditorDraft(draftFromRoutine(routine));
                              }}
                              className="rounded-full bg-surface-card px-3.5 py-2 text-sm font-semibold text-text-primary"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              aria-label={`Subir ${routine.name}`}
                              disabled={index === 0 || isReordering}
                              onClick={() => handleMove(index, -1)}
                              className="rounded-full bg-surface-card px-3 py-2 text-xs font-semibold text-text-secondary disabled:opacity-40"
                            >
                              Subir
                            </button>
                            <button
                              type="button"
                              aria-label={`Bajar ${routine.name}`}
                              disabled={index === routines.length - 1 || isReordering}
                              onClick={() => handleMove(index, 1)}
                              className="rounded-full bg-surface-card px-3 py-2 text-xs font-semibold text-text-secondary disabled:opacity-40"
                            >
                              Bajar
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${routine.name}`}
                              onClick={() => setDeleteTarget(routine)}
                              className="ml-auto rounded-full bg-surface-card px-3.5 py-2 text-sm font-semibold text-macro-protein"
                            >
                              Eliminar
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {catalog.length > 0 && (
                      <div className="hidden rounded-2xl bg-surface-card p-3 lg:block">
                        <MuscleMap sets={muscleSets} />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <RestVetoDialog
        isOpen={vetoPending !== null}
        routineName={vetoPending?.routine.name ?? ""}
        warningReason={vetoPending?.warning_reason ?? null}
        onCancel={() => setVetoPending(null)}
        onConfirm={() => {
          if (!vetoPending) return;
          const confirmed = vetoPending;
          setVetoPending(null);
          onStartRoutine(confirmed);
        }}
      />

      <DeleteRoutineDialog
        isOpen={deleteTarget !== null}
        routineName={deleteTarget?.name ?? ""}
        isDeleting={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}
