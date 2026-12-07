import type { StoredSet } from "../../api/client";
import { type DraftExercise, type DraftSet, toLoggedSet } from "./session";

interface ExerciseTableProps {
  exercise: DraftExercise;
  previous: StoredSet[];
  onChangeSet: (setKey: string, changes: Partial<DraftSet>) => void;
  onAddSet: () => void;
  onRemove: () => void;
}

const FIELD =
  "w-20 rounded-xl border border-border-hairline bg-surface-card px-2 py-1.5 text-center text-sm font-semibold tabular-nums";

export function ExerciseTable({
  exercise,
  previous,
  onChangeSet,
  onAddSet,
  onRemove,
}: ExerciseTableProps) {
  const { info, sets } = exercise;
  const unit = info.load_convention === "per_hand" ? "kg / mano" : "kg";

  return (
    <section aria-label={info.name} className="mt-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">{info.name}</h3>
        <button type="button" onClick={onRemove} className="text-sm text-text-secondary">
          Quitar
        </button>
      </div>
      <ul className="space-y-2">
        {sets.map((set, index) => {
          const last = previous[index];
          const label = `serie ${index + 1}`;
          return (
            <li
              key={set.key}
              className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-2 ${
                set.isDone ? "bg-green-50" : "bg-surface-subtle"
              }`}
            >
              <span className="w-6 text-sm font-semibold">{index + 1}</span>
              <span className="w-28 text-sm text-text-secondary tabular-nums">
                {last ? `${last.weight_kg} kg × ${last.reps}` : "—"}
              </span>
              <label className="flex items-center gap-1.5 text-xs text-text-muted">
                <input
                  type="number"
                  min={0}
                  max={600}
                  step={0.5}
                  inputMode="decimal"
                  aria-label={`Peso, ${label}`}
                  value={set.weight}
                  disabled={set.isDone}
                  onChange={(e) => onChangeSet(set.key, { weight: e.target.value })}
                  className={FIELD}
                />
                {unit}
              </label>
              <label className="flex items-center gap-1.5 text-xs text-text-muted">
                <input
                  type="number"
                  min={1}
                  max={100}
                  inputMode="numeric"
                  aria-label={`Repeticiones, ${label}`}
                  value={set.reps}
                  disabled={set.isDone}
                  onChange={(e) => onChangeSet(set.key, { reps: e.target.value })}
                  className={FIELD}
                />
                reps
              </label>
              <label className="flex items-center gap-1.5 text-xs text-text-secondary">
                <input
                  type="checkbox"
                  checked={set.isWarmup}
                  onChange={(e) => onChangeSet(set.key, { isWarmup: e.target.checked })}
                />
                Calentamiento
              </label>
              <button
                type="button"
                aria-pressed={set.isDone}
                aria-label={`Hecho, ${label}`}
                disabled={!set.isDone && !toLoggedSet(info.exercise_id, set)}
                onClick={() => onChangeSet(set.key, { isDone: !set.isDone })}
                className={`ml-auto rounded-full px-4 py-1.5 text-sm font-semibold disabled:opacity-40 ${
                  set.isDone ? "bg-domain-nutrition-ink text-white" : "bg-surface-card"
                }`}
              >
                {set.isDone ? "✓" : "Hecho"}
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onAddSet}
        className="mt-2 text-sm font-semibold text-domain-running-ink"
      >
        + Añadir serie
      </button>
    </section>
  );
}
