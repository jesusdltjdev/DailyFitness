import { type FormEvent, type InputHTMLAttributes, type ReactNode, useState } from "react";
import { saveError } from "./format";

const CONTROL =
  "w-full rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-sm tabular-nums disabled:bg-surface-subtle disabled:text-text-muted";

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-text-secondary">{label}</span>
      <input type="number" className={CONTROL} {...input} />
      {hint && <span className="mt-1 block text-xs text-text-muted">{hint}</span>}
    </label>
  );
}

export function SelectField<Value extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  value: Value;
  options: ReadonlyArray<readonly [Value, string]>;
  onChange: (value: Value) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-text-secondary">{label}</span>
      <select
        className={CONTROL}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as Value)}
      >
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
      {hint && <span className="mt-1 block text-xs text-text-muted">{hint}</span>}
    </label>
  );
}

/** Form with save and cancel. `onSave` resolves with the API error, if any. */
export function EditForm({
  label,
  onSave,
  onCancel,
  children,
}: {
  label: string;
  onSave: () => Promise<unknown>;
  onCancel: () => void;
  children: ReactNode;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setMessage(null);
    try {
      const error = await onSave();
      if (error) setMessage(saveError(error));
    } catch {
      setMessage(saveError(null));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form aria-label={label} onSubmit={(event) => void submit(event)} className="mt-3">
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      {message && (
        <p role="alert" className="mt-3 text-sm text-macro-protein">
          {message}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-full bg-domain-running-ink px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {isSaving ? "Guardando…" : "Guardar"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full bg-surface-subtle px-5 py-2 text-sm font-semibold text-text-secondary"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
