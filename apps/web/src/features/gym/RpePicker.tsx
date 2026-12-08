import { useId, useState } from "react";
import { rateStrengthSession } from "../../api/client";

const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Closed 1-10 effort of a watch gym session that arrived without one. */
export function RpePicker({
  userId,
  workoutId,
  onRated,
}: {
  userId: string;
  workoutId: string;
  onRated: () => void;
}) {
  const name = useId();
  const [rpe, setRpe] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async () => {
    if (rpe === null) return;
    setIsSaving(true);
    setFailed(false);
    const res = await rateStrengthSession({
      path: { user_id: userId, workout_id: workoutId },
      body: { srpe: rpe },
    }).catch(() => null);
    setIsSaving(false);
    if (res?.response?.ok) onRated();
    else setFailed(true);
  };

  return (
    <fieldset className="mt-3">
      <legend className="text-sm font-semibold">Esfuerzo percibido (RPE)</legend>
      <p className="text-xs text-text-secondary">1 muy suave · 10 máximo</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {VALUES.map((value) => (
          <label key={value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={value}
              checked={rpe === value}
              onChange={() => setRpe(value)}
              className="peer sr-only"
            />
            <span className="tabular-nums flex h-9 w-9 items-center justify-center rounded-full border border-border-hairline bg-surface-card text-sm font-semibold peer-checked:border-domain-strength-ink peer-checked:bg-domain-strength-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-domain-running-ink">
              {value}
            </span>
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={() => void save()}
        disabled={rpe === null || isSaving}
        className="mt-2 rounded-full bg-domain-running-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
      >
        {isSaving ? "Guardando…" : "Guardar valoración"}
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-macro-protein">
          No se pudo guardar la valoración. Vuelve a intentarlo.
        </p>
      )}
    </fieldset>
  );
}
