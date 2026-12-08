import { useModalDialog } from "../../../hooks/useModalDialog";

const DEFAULT_VETO_REASON =
  "Hoy tus métricas de recuperación o de carga aconsejan no entrenar fuerza. Puedes hacerlo igualmente: la sesión quedará marcada como hecha en contra del consejo.";

interface RestVetoDialogProps {
  isOpen: boolean;
  routineName: string;
  warningReason: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function RestVetoDialog({
  isOpen,
  routineName,
  warningReason,
  onConfirm,
  onCancel,
}: RestVetoDialogProps) {
  const dialogRef = useModalDialog(isOpen, onCancel);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-text-primary/40 p-4 backdrop-blur-xs">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="rest-veto-title"
        aria-describedby="rest-veto-body"
        className="w-full max-w-md rounded-[28px] border border-macro-protein/30 bg-surface-card p-6 shadow-xl"
      >
        <div className="mb-3 inline-flex items-center rounded-full bg-macro-protein/10 px-3 py-1 text-xs font-semibold text-macro-protein">
          Aviso de recuperación
        </div>
        <h2 id="rest-veto-title" className="text-lg font-semibold text-macro-protein">
          Hoy tu recuperación aconseja descansar…
        </h2>
        <p id="rest-veto-body" className="mt-3 text-sm leading-relaxed text-text-primary">
          {warningReason?.trim() || DEFAULT_VETO_REASON}
        </p>
        <p className="mt-2 text-xs text-text-secondary">
          Rutina seleccionada:{" "}
          <span className="font-semibold text-text-primary">{routineName}</span>
        </p>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full bg-surface-subtle px-4 py-2 text-sm font-semibold text-text-primary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-macro-protein px-4 py-2 text-sm font-semibold text-white"
          >
            Continuar igualmente
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteRoutineDialogProps {
  isOpen: boolean;
  routineName: string;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteRoutineDialog({
  isOpen,
  routineName,
  isDeleting,
  onConfirm,
  onCancel,
}: DeleteRoutineDialogProps) {
  const dialogRef = useModalDialog(isOpen, onCancel);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-text-primary/40 p-4 backdrop-blur-xs">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-routine-title"
        aria-describedby="delete-routine-body"
        className="w-full max-w-md rounded-[28px] border border-border-hairline bg-surface-card p-6 shadow-xl"
      >
        <h2 id="delete-routine-title" className="text-lg font-semibold text-text-primary">
          ¿Eliminar rutina?
        </h2>
        <p id="delete-routine-body" className="mt-2 text-sm text-text-secondary">
          Se eliminará <span className="font-semibold text-text-primary">«{routineName}»</span>. Las
          sesiones ya registradas en tu historial se conservan.
        </p>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="rounded-full bg-surface-subtle px-4 py-2 text-sm font-semibold text-text-primary disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="rounded-full bg-macro-protein px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {isDeleting ? "Eliminando…" : "Eliminar rutina"}
          </button>
        </div>
      </div>
    </div>
  );
}
