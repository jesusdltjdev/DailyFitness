import { useCallback, useEffect, useRef, useState } from "react";
import {
  type ExerciseHistoryItem,
  type ExerciseInfo,
  listExerciseHistory,
  listExercises,
  listStrengthSessions,
  logStrengthSession,
  type RoutineStart,
  type SessionSummaryResult,
  type StrengthExercise,
  type StrengthSession,
  summarizeStrengthSession,
} from "../../api/client";
import { formatDay } from "../summary/format";
import { newExercise, newSet, replaceExercise, restsAfter, supersetLabels } from "./draft";
import { ExerciseTable } from "./ExerciseTable";
import { fromPlan } from "./fromPlan";
import { RpePicker } from "./RpePicker";
import { routineToDraftExercises } from "./routines/model";
import { RoutinesPanel } from "./routines/RoutinesPanel";
import { SummaryPanel } from "./SummaryPanel";
import {
  clock,
  completedSets,
  type DraftExercise,
  type DraftSet,
  localIso,
  volumeKg,
} from "./session";
import { loadDraft, storeDraft } from "./storage";

export const DEMO_NOTICE =
  "Perfil Demo de solo lectura: puedes probar el registro, pero no se guarda.";
const CARD = "rounded-[22px] bg-surface-card p-6";
/** The rest can be rated in the history. */
const UNRATED_SHOWN = 3;

const dayOf = (session: StrengthSession) =>
  formatDay(localIso(new Date(session.started_at)).slice(0, 10));

/** Counted as in the history: warm-ups are left out. */
function workingSets({ sets }: StrengthSession): string {
  const count = sets.filter((set) => !set.is_warmup).length;
  return `${count} ${count === 1 ? "serie" : "series"}`;
}

interface GymViewProps {
  userId: string;
  isDemo: boolean;
  onSaved: () => void;
  /** The view stays mounted: stored sessions are read again each time it is shown. */
  isVisible?: boolean;
  /** Today's prescribed strength work, asked to start from Entreno. */
  plan?: StrengthExercise[] | null;
  onPlanHandled?: () => void;
}

interface Running {
  sessionId: string;
  startedAt: Date;
  fromRoutine: boolean;
  againstAdvice: boolean;
}

const GYM_TABS = [
  { id: "live", label: "Gimnasio en vivo" },
  { id: "routines", label: "Mis rutinas" },
] as const;

type GymTab = (typeof GYM_TABS)[number]["id"];

/** Mount with `key={userId}`: the draft belongs to one athlete. */
export function GymView({
  userId,
  isDemo,
  onSaved,
  isVisible = true,
  plan,
  onPlanHandled,
}: GymViewProps) {
  const [tab, setTab] = useState<GymTab>("live");
  const [catalog, setCatalog] = useState<ExerciseInfo[]>([]);
  const [history, setHistory] = useState<StrengthSession[]>([]);
  const [past, setPast] = useState<ExerciseHistoryItem[]>([]);
  const [summary, setSummary] = useState<SessionSummaryResult | null>(null);
  const [isRestored, setIsRestored] = useState(false);
  const [exercises, setExercises] = useState<DraftExercise[]>([]);
  const [srpe, setSrpe] = useState(7);
  const [minutes, setMinutes] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [restUntil, setRestUntil] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const running = useRef<Running | null>(null);

  const loadHistory = useCallback(async () => {
    const [sessions, exercisesDone] = await Promise.all([
      listStrengthSessions({ path: { user_id: userId } }),
      listExerciseHistory({ path: { user_id: userId } }),
    ]);
    setHistory(sessions.data?.sessions ?? []);
    setPast(exercisesDone.data?.exercises ?? []);
  }, [userId]);

  useEffect(() => {
    listExercises()
      .then((res) => {
        const loaded = res.data?.exercises ?? [];
        setCatalog(loaded);
        if (loaded.length === 0) return;
        const draft = loadDraft(userId, loaded);
        // A draft left without exercises has nothing to resume.
        if (draft && draft.exercises.length > 0) {
          running.current = {
            sessionId: draft.sessionId,
            startedAt: draft.startedAt,
            fromRoutine: draft.fromRoutine === true,
            againstAdvice: draft.againstAdvice === true,
          };
          setExercises(draft.exercises);
          setSrpe(draft.srpe);
          setMinutes(draft.minutes);
          setRestUntil(draft.restUntil);
        }
        setIsRestored(true);
      })
      .catch(() => setMessage("No se pudo cargar el catálogo de ejercicios."));
  }, [userId]);

  useEffect(() => {
    if (isVisible) loadHistory().catch(() => setHistory([]));
  }, [isVisible, loadHistory]);

  // Not before restoring, or the empty first render would erase the stored session.
  useEffect(() => {
    if (!isRestored) return;
    storeDraft(
      userId,
      running.current && { ...running.current, exercises, srpe, minutes, restUntil },
    );
  }, [isRestored, userId, exercises, srpe, minutes, restUntil]);

  useEffect(() => {
    if (!plan || !isRestored) return;
    setTab("live");
    if (running.current) {
      setMessage("Ya hay una sesión en curso: termínala o descártala para empezar la de hoy.");
    } else {
      running.current = {
        sessionId: crypto.randomUUID(),
        startedAt: new Date(),
        fromRoutine: false,
        againstAdvice: false,
      };
      setNow(Date.now());
      setSummary(null);
      setExercises(fromPlan(plan, catalog));
      setMessage(null);
    }
    onPlanHandled?.();
  }, [plan, isRestored, catalog, onPlanHandled]);

  const handleStartRoutine = (start: RoutineStart) => {
    setTab("live");
    if (running.current) {
      setMessage("Ya hay una sesión en curso: termínala o descártala para empezar esta rutina.");
      return;
    }
    running.current = {
      sessionId: crypto.randomUUID(),
      startedAt: new Date(),
      fromRoutine: true,
      againstAdvice: start.against_advice,
    };
    setNow(Date.now());
    setSummary(null);
    setExercises(routineToDraftExercises(start.routine, catalog));
    setMessage(null);
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const previousOf = (exerciseId: string) => past.find((h) => h.exercise_id === exerciseId);

  const edit = (change: (list: DraftExercise[]) => DraftExercise[]) => {
    setSummary(null);
    setExercises(change);
  };

  const addExercise = (exerciseId: string) => {
    const info = catalog.find((e) => e.exercise_id === exerciseId);
    if (!info) return;
    running.current ??= {
      sessionId: crypto.randomUUID(),
      startedAt: new Date(),
      fromRoutine: false,
      againstAdvice: false,
    };
    const added = newExercise(info, previousOf(exerciseId)?.last_sets ?? []);
    edit((list) => [...list, added]);
    setMessage(null);
  };

  const replace = (key: string, exerciseId: string) => {
    const info = catalog.find((e) => e.exercise_id === exerciseId);
    if (!info) return;
    edit((list) => replaceExercise(list, key, info, previousOf(exerciseId)?.last_sets ?? []));
  };

  const removeExercise = (key: string) => {
    // A session left without exercises has nothing to finish or discard: it must not block a new one.
    // Decided here and not in the storing effect, which can run late with the previous, empty list.
    if (exercises.every((e) => e.key === key)) running.current = null;
    edit((list) => list.filter((e) => e.key !== key));
  };

  const updateExercise = (key: string, change: (sets: DraftSet[]) => DraftSet[]) =>
    edit((list) => list.map((e) => (e.key === key ? { ...e, sets: change(e.sets) } : e)));

  const changeSet = (exerciseKey: string, setKey: string, changes: Partial<DraftSet>) => {
    const seconds = changes.isDone ? restsAfter(exercises, exerciseKey, setKey) : 0;
    if (seconds > 0) {
      const startedRest = Date.now();
      setNow(startedRest);
      setRestUntil(startedRest + seconds * 1000);
    }
    updateExercise(exerciseKey, (sets) =>
      sets.map((s) => (s.key === setKey ? { ...s, ...changes } : s)),
    );
  };

  const elapsed = running.current
    ? Math.max(0, Math.floor((now - running.current.startedAt.getTime()) / 1000))
    : 0;
  const rest = Math.max(0, Math.ceil((restUntil - now) / 1000));
  const done = completedSets(exercises);
  const duration = minutes === "" ? Math.max(1, Math.round(elapsed / 60)) : Number(minutes);

  const reset = () => {
    running.current = null;
    // Cleared here too: the storing effect runs later than the save that follows.
    storeDraft(userId, null);
    setExercises([]);
    setSummary(null);
    setSrpe(7);
    setMinutes("");
    setRestUntil(0);
  };

  const discard = () => {
    if (!window.confirm("¿Descartar la sesión en curso? Se perderán sus series.")) return;
    reset();
    setMessage("Sesión descartada.");
  };

  const review = async () => {
    setMessage(null);
    const res = await summarizeStrengthSession({
      path: { user_id: userId },
      body: { sets: done },
    }).catch(() => null);
    if (res?.data) setSummary(res.data);
    else setMessage("No se pudo calcular el resumen. Puedes volver a intentarlo.");
  };

  const finish = async () => {
    if (!running.current) return;
    setIsSaving(true);
    setMessage(null);
    try {
      const res = await logStrengthSession({
        path: { user_id: userId },
        body: {
          session_id: running.current.sessionId,
          started_at: localIso(running.current.startedAt),
          duration_min: duration,
          srpe,
          sets: done,
          ...(running.current.fromRoutine ? { from_routine: true } : {}),
        },
      });
      if (!res.response?.ok) throw new Error();
      reset();
      setMessage("Sesión guardada.");
      await loadHistory();
      onSaved();
    } catch {
      setMessage("No se pudo guardar la sesión. Tus series siguen aquí: vuelve a intentarlo.");
    } finally {
      setIsSaving(false);
    }
  };

  const rated = () => {
    loadHistory().catch(() => setHistory([]));
    onSaved();
  };

  const unrated = history.filter((session) => session.srpe === null);
  const labels = supersetLabels(exercises);
  const nameOf = (id: string) => catalog.find((e) => e.exercise_id === id)?.name ?? id;
  const canSave = !isDemo && !isSaving && done.length > 0 && duration >= 1 && duration <= 600;

  return (
    <div>
      <div className="mb-5 inline-flex gap-1 rounded-xl bg-surface-card p-1">
        {GYM_TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-5 py-1.5 text-sm font-semibold ${
              tab === id ? "bg-surface-subtle text-text-primary" : "text-text-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "routines" ? (
        <RoutinesPanel
          userId={userId}
          isDemo={isDemo}
          isVisible={isVisible && tab === "routines"}
          catalog={catalog}
          exerciseHistory={past}
          onStartRoutine={handleStartRoutine}
        />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_24rem]">
          <div className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold text-domain-strength-ink">Modo gimnasio en vivo</h2>
                {running.current?.againstAdvice && (
                  <span className="rounded-full bg-macro-protein/10 px-3 py-0.5 text-xs font-semibold text-macro-protein">
                    Hecho contra la recomendación
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-text-secondary tabular-nums">
                {running.current && `${clock(elapsed)} en curso · `}
                {done.length} {done.length === 1 ? "serie" : "series"} ·{" "}
                {volumeKg(exercises).toLocaleString("es-ES")} kg
              </p>
            </div>

            {rest > 0 && (
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-text-primary p-4 text-white">
                <div>
                  <p className="text-xs font-semibold uppercase">Descanso activo</p>
                  <p className="text-2xl font-semibold tabular-nums">{clock(rest)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setRestUntil((until) => until + 15_000)}
                  className="ml-auto rounded-full bg-white/15 px-4 py-2 text-sm font-semibold"
                >
                  +15 s
                </button>
                <button
                  type="button"
                  onClick={() => setRestUntil(0)}
                  className="rounded-full bg-domain-running-ink px-4 py-2 text-sm font-semibold"
                >
                  Saltar
                </button>
              </div>
            )}

            {exercises.map((exercise, index) => (
              <ExerciseTable
                key={exercise.key}
                exercise={exercise}
                history={previousOf(exercise.info.exercise_id)}
                catalog={catalog}
                supersetLabel={labels.get(exercise.key)}
                canSuperset={index > 0}
                onReplace={(exerciseId) => replace(exercise.key, exerciseId)}
                onToggleSuperset={() =>
                  edit((list) =>
                    list.map((e) =>
                      e.key === exercise.key ? { ...e, inSuperset: !e.inSuperset } : e,
                    ),
                  )
                }
                onChangeSet={(setKey, changes) => changeSet(exercise.key, setKey, changes)}
                onAddSet={() => updateExercise(exercise.key, (s) => [...s, newSet(s.at(-1))])}
                onRemove={() => removeExercise(exercise.key)}
              />
            ))}

            <label className="mt-6 block text-sm font-semibold">
              Añadir ejercicio
              <select
                value=""
                onChange={(e) => addExercise(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-border-hairline bg-surface-subtle px-3 py-2 font-medium"
              >
                <option value="">Elige un ejercicio del catálogo…</option>
                {catalog.map((e) => (
                  <option key={e.exercise_id} value={e.exercise_id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className={CARD}>
            <h2 className="text-lg font-semibold">Cierre de la sesión</h2>
            <label className="mt-4 block text-sm font-semibold text-domain-strength-ink">
              Esfuerzo percibido (sRPE): {srpe} / 10
              <input
                type="range"
                min={1}
                max={10}
                value={srpe}
                onChange={(e) => setSrpe(Number(e.target.value))}
                className="mt-2 block w-full"
              />
            </label>
            <label className="mt-4 block text-sm font-semibold">
              Duración (min)
              <input
                type="number"
                min={1}
                max={600}
                value={minutes}
                placeholder={String(duration)}
                onChange={(e) => setMinutes(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-border-hairline px-3 py-2 tabular-nums"
              />
            </label>
            {summary && (
              <SummaryPanel summary={summary} nameOf={nameOf} durationMin={duration} srpe={srpe} />
            )}
            {isDemo && <p className="mt-4 text-sm text-text-secondary">{DEMO_NOTICE}</p>}
            <button
              type="button"
              onClick={() => void (summary ? finish() : review())}
              disabled={summary ? !canSave : done.length === 0}
              className="mt-4 w-full rounded-full bg-domain-running-ink py-3 font-semibold text-white disabled:opacity-40"
            >
              {isSaving ? "Guardando…" : summary ? "Guardar sesión" : "Finalizar sesión"}
            </button>
            {exercises.length > 0 && (
              <button
                type="button"
                onClick={discard}
                className="mt-2 w-full text-sm text-text-secondary"
              >
                Descartar sesión
              </button>
            )}
            <p role="status" className="mt-3 text-sm text-text-secondary">
              {message}
            </p>

            {history[0] && (
              <div className="mt-4 rounded-2xl bg-surface-subtle p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">Última sesión · {history[0].name}</p>
                  {history[0].against_advice && (
                    <span className="rounded-full bg-macro-protein/10 px-2.5 py-0.5 text-xs font-semibold text-macro-protein">
                      Hecho contra la recomendación
                    </span>
                  )}
                </div>
                <p className="text-text-secondary tabular-nums">
                  {dayOf(history[0])} · {history[0].duration_min} min · {workingSets(history[0])} ·{" "}
                  {history[0].srpe === null ? "sin valorar" : `sRPE ${history[0].srpe}`}
                  {history[0].hr_avg_bpm !== null && ` · FC media ${history[0].hr_avg_bpm} lpm`}
                </p>
              </div>
            )}

            {unrated.length > 0 && (
              <section aria-label="Sesiones sin valorar" className="mt-4 text-sm">
                <h3 className="font-semibold">Sesiones sin valorar ({unrated.length})</h3>
                <p className="text-text-secondary">No cuentan en la carga hasta que las valores.</p>
                <ul className="mt-2 space-y-2">
                  {unrated.slice(0, UNRATED_SHOWN).map((session) => (
                    <li key={session.workout_id} className="rounded-2xl bg-surface-subtle p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="tabular-nums font-semibold">
                          {session.name} · {dayOf(session)} · {session.duration_min} min
                        </p>
                        {session.against_advice && (
                          <span className="rounded-full bg-macro-protein/10 px-2.5 py-0.5 text-xs font-semibold text-macro-protein">
                            Hecho contra la recomendación
                          </span>
                        )}
                      </div>
                      {!isDemo && (
                        <RpePicker userId={userId} workoutId={session.workout_id} onRated={rated} />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
