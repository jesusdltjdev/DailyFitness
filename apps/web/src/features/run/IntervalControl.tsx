import { useState } from "react";
import { clearRunInterval, setRunInterval } from "../../api/client";

const SAVE_ERROR = "No se pudo guardar el cambio. Inténtalo de nuevo.";

/** Marks a run as intervals by hand, or hands it back to the automatic detection. */
export function IntervalControl({
  userId,
  runId,
  isInterval,
  origin,
  onSaved,
}: {
  userId: string;
  runId: string;
  isInterval: boolean;
  origin: "auto" | "manual";
  onSaved: () => Promise<void>;
}) {
  // The value being saved; the switch falls back to the stored one when the request ends.
  const [pending, setPending] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const checked = pending ?? isInterval;
  const path = { user_id: userId, run_id: runId };

  const save = async (request: () => Promise<{ response?: Response }>) => {
    setSaving(true);
    setFailed(false);
    const ok = await request().then(
      ({ response }) => response?.ok === true,
      () => false,
    );
    if (ok) await onSaved();
    else setFailed(true);
    setPending(null);
    setSaving(false);
  };

  const toggle = () => {
    setPending(!checked);
    void save(() => setRunInterval({ path, body: { is_interval: !checked } }));
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={saving}
        onClick={toggle}
        className="flex items-center gap-2 font-semibold disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className={`flex h-6 w-11 items-center rounded-full border border-border-hairline p-0.5 ${
            checked ? "justify-end bg-domain-running-ink" : "justify-start bg-surface-subtle"
          }`}
        >
          <span className="size-4.5 rounded-full bg-surface-card shadow" />
        </span>
        Series / intervalos
      </button>
      <span className="text-xs text-text-secondary">
        {origin === "manual" ? "Marcado a mano" : "Detectado automáticamente"}
      </span>
      {origin === "manual" && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void save(() => clearRunInterval({ path }))}
          className="text-xs font-semibold text-text-primary underline disabled:opacity-60"
        >
          Volver a automático
        </button>
      )}
      {failed && (
        <p role="alert" className="w-full text-xs text-text-primary">
          {SAVE_ERROR}
        </p>
      )}
    </div>
  );
}
