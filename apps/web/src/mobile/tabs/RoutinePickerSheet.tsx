import { MUSCLE_GROUP_LABELS } from "../briefing/briefingModel";
import type { GymRoutine } from "../types";
import { useModalA11y } from "../useModalA11y";
import { DumbbellIcon } from "./tabShared";

interface RoutinePickerSheetProps {
  routines: GymRoutine[];
  activeRoutineId: string | null;
  onSelect: (routineId: string) => void;
  onClose: () => void;
}

export function RoutinePickerSheet({
  routines,
  activeRoutineId,
  onSelect,
  onClose,
}: RoutinePickerSheetProps) {
  const dialogRef = useModalA11y<HTMLDivElement>(onClose);
  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Elegir otra rutina"
      className="absolute inset-0 z-40 flex items-end bg-text-primary/40 p-2.5"
    >
      <div className="max-h-[82%] w-full overflow-y-auto overscroll-contain rounded-[28px] border border-border-hairline bg-surface-card p-4 shadow-[0_16px_40px_rgba(28,28,30,0.22)]">
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-border-hairline" aria-hidden="true" />

        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-text-primary">Elegir otra rutina</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-surface-subtle px-3 py-1 text-[11.5px] font-semibold text-domain-running-ink hover:bg-border-hairline/70"
          >
            Cerrar
          </button>
        </div>

        <p className="mt-1 text-[11.5px] leading-snug text-text-secondary">
          Cambia la rutina activa solo en esta sesión. Tus rutinas guardadas permanecen intactas.
        </p>

        <div className="mt-3 space-y-2.5">
          {routines.map((routine) => {
            const isSelected = routine.id === activeRoutineId;
            return (
              <button
                key={routine.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  onSelect(routine.id);
                  onClose();
                }}
                className={`w-full rounded-[18px] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink ${
                  isSelected
                    ? "border-domain-running-ink bg-[#EAF3FF]/65"
                    : "border-border-hairline bg-surface-subtle/50 hover:bg-surface-subtle"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FFF2E6] text-domain-strength">
                      <DumbbellIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-text-primary">
                        {routine.name}
                      </p>
                      <p className="tabular-nums text-[11px] text-text-secondary">
                        Fuerza · {routine.durationMin} min · {routine.exercises.length} ejercicios ·{" "}
                        {routine.totalSets} series
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {isSelected && (
                      <span className="rounded-full bg-domain-running-ink px-2 py-0.5 text-[10px] font-semibold text-white">
                        Activa
                      </span>
                    )}
                    {routine.isCustom && (
                      <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[10px] font-semibold text-domain-strength-ink">
                        Rutina propia
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1">
                  {routine.muscleGroups.map((group) => (
                    <span
                      key={group}
                      className="rounded-full bg-surface-card px-2 py-0.5 text-[10px] font-medium text-text-secondary"
                    >
                      {MUSCLE_GROUP_LABELS[group]}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
