import { useCallback, useEffect, useRef, useState } from "react";
import {
  type ExerciseInfo,
  listExercises,
  listStrengthSessions,
  logStrengthSession,
  type StrengthSession,
} from "../../api/client";
import { ExerciseTable } from "./ExerciseTable";
import {
  clock,
  completedSets,
  type DraftExercise,
  type DraftSet,
  localIso,
  previousSets,
  volumeKg,
} from "./session";

export const DEMO_NOTICE =
  "Perfil Demo de solo lectura: puedes probar el registro, pero no se guarda.";
const REST_SECONDS = 90;
const CARD = "rounded-[22px] bg-surface-card p-6";

interface GymViewProps {
  userId: string;
  isDemo: boolean;
  onSaved: () => void;
}

interface Running {
  sessionId: string;
  startedAt: Date;
}

const newSet = (from?: Pick<DraftSet, "weight" | "reps">): DraftSet => ({
  key: crypto.randomUUID(),
  weight: from?.weight ?? "",
  reps: from?.reps ?? "",
  isWarmup: false,
  isDone: false,
});

/** Mount with `key={userId}`: the draft belongs to one athlete. */
export function GymView({ userId, isDemo, onSaved }: GymViewProps) {
  const [catalog, setCatalog] = useState<ExerciseInfo[]>([]);
  const [history, setHistory] = useState<StrengthSession[]>([]);
  const [exercises, setExercises] = useState<DraftExercise[]>([]);
  const [srpe, setSrpe] = useState(7);
  const [minutes, setMinutes] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [restUntil, setRestUntil] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const running = useRef<Running | null>(null);

  const loadHistory = useCallback(async () => {
    const res = await listStrengthSessions({ path: { user_id: userId } });
    setHistory(res.data?.sessions ?? []);
  }, [userId]);

  useEffect(() => {
    listExercises()
      .then((res) => setCatalog(res.data?.exercises ?? []))
      .catch(() => setMessage("No se pudo cargar el catálogo de ejercicios."));
    loadHistory().catch(() => setHistory([]));
  }, [loadHistory]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const addExercise = (exerciseId: string) => {
    const info = catalog.find((e) => e.exercise_id === exerciseId);
    if (!info) return;
    running.current ??= { sessionId: crypto.randomUUID(), startedAt: new Date() };
    const last = previousSets(history, exerciseId);
    const sets = last.length
      ? last.map((s) => newSet({ weight: String(s.weight_kg), reps: String(s.reps) }))
      : [newSet()];
    setExercises((list) => [...list, { key: crypto.randomUUID(), info, sets }]);
    setMessage(null);
  };

  const updateExercise = (key: string, change: (sets: DraftSet[]) => DraftSet[]) =>
    setExercises((list) => list.map((e) => (e.key === key ? { ...e, sets: change(e.sets) } : e)));

  const changeSet = (exerciseKey: string, setKey: string, changes: Partial<DraftSet>) => {
    if (changes.isDone) {
      const startedRest = Date.now();
      setNow(startedRest);
      setRestUntil(startedRest + REST_SECONDS * 1000);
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
        },
      });
      if (!res.response?.ok) throw new Error();
      running.current = null;
      setExercises([]);
      setMinutes("");
      setRestUntil(0);
      setMessage("Sesión guardada.");
      await loadHistory();
      onSaved();
    } catch {
      setMessage("No se pudo guardar la sesión. Tus series siguen aquí: vuelve a intentarlo.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_24rem]">
      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-domain-strength-ink">Modo Gimnasio en Vivo</h2>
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

        {exercises.map((exercise) => (
          <ExerciseTable
            key={exercise.key}
            exercise={exercise}
            previous={previousSets(history, exercise.info.exercise_id)}
            onChangeSet={(setKey, changes) => changeSet(exercise.key, setKey, changes)}
            onAddSet={() => updateExercise(exercise.key, (s) => [...s, newSet(s.at(-1))])}
            onRemove={() => setExercises((list) => list.filter((e) => e.key !== exercise.key))}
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
        {isDemo && <p className="mt-4 text-sm text-text-secondary">{DEMO_NOTICE}</p>}
        <button
          type="button"
          onClick={() => void finish()}
          disabled={isDemo || isSaving || done.length === 0 || duration < 1 || duration > 600}
          className="mt-4 w-full rounded-full bg-domain-running-ink py-3 font-semibold text-white disabled:opacity-40"
        >
          {isSaving ? "Guardando…" : "Finalizar sesión"}
        </button>
        <p role="status" className="mt-3 text-sm text-text-secondary">
          {message}
        </p>

        {history[0] && (
          <div className="mt-4 rounded-2xl bg-surface-subtle p-4 text-sm">
            <p className="font-semibold">Última sesión</p>
            <p className="text-text-secondary tabular-nums">
              {new Date(history[0].started_at).toLocaleDateString("es-ES")} ·{" "}
              {history[0].duration_min} min · {history[0].sets.length} series · sRPE{" "}
              {history[0].srpe}
              {history[0].hr_avg_bpm !== null && ` · FC media ${history[0].hr_avg_bpm} lpm`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
