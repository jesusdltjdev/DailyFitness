import { useState } from "react";
import { formatDayMonthShortEs } from "../data/chartDateAxis";
import { resolveWeighInTime } from "../displayToday";
import { useMockStore } from "../MockStoreContext";
import { useModalA11y } from "../useModalA11y";

function formatKgEs(value: number): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export function WeightLogModal({
  initialWeightKg,
  initialBodyFatPct,
  onClose,
}: {
  initialWeightKg: number;
  initialBodyFatPct: number;
  onClose: () => void;
}) {
  const dialogRef = useModalA11y<HTMLDivElement>(onClose);
  const { logWeight, displayTodayIso, state } = useMockStore();
  const weighInTime = resolveWeighInTime(state.activeScenarioId, new Date());
  const [weightKg, setWeightKg] = useState<number>(initialWeightKg);
  const [bodyFatPct, setBodyFatPct] = useState<number>(initialBodyFatPct);
  const [syncAppleHealth, setSyncAppleHealth] = useState<boolean>(true);

  const adjustWeight = (delta: number) => {
    setWeightKg((prev) => {
      const next = Math.round((prev + delta) * 10) / 10;
      return Math.min(180, Math.max(35, next));
    });
  };

  const adjustFat = (delta: number) => {
    setBodyFatPct((prev) => {
      const next = Math.round((prev + delta) * 10) / 10;
      return Math.min(45, Math.max(5, next));
    });
  };

  const handleSave = () => {
    logWeight(weightKg, bodyFatPct, syncAppleHealth);
    onClose();
  };

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/40"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Registrar peso"
        className="flex max-h-[92%] w-full flex-col overflow-hidden rounded-t-[32px] bg-surface-canvas pb-4 shadow-[0_-12px_36px_rgba(28,28,30,0.22)]"
      >
        <div className="shrink-0">
          {/* Drag handle */}
          <div className="flex justify-center pt-2.5" aria-hidden="true">
            <div className="h-[5px] w-9 rounded-full bg-text-tertiary/45" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between border-b border-border-hairline px-4 py-3">
            <button
              type="button"
              onClick={onClose}
              className="hit-area relative text-[14.5px] font-medium text-domain-running-ink transition-opacity hover:opacity-75"
            >
              Cancelar
            </button>
            <h2 className="text-[15.5px] font-bold text-text-primary">Registrar peso</h2>
            <button
              type="button"
              onClick={handleSave}
              className="hit-area relative text-[14.5px] font-semibold text-domain-running-ink transition-opacity hover:opacity-75"
            >
              Guardar
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pt-3.5">
          {/* Closed stepper weight card */}
          <div className="rounded-[22px] bg-surface-card p-4 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
              PESO CORPORAL
            </p>

            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Restar 0,1 kg"
                onClick={() => adjustWeight(-0.1)}
                className="flex h-11 w-14 items-center justify-center rounded-[14px] bg-surface-subtle text-[15px] font-bold text-text-primary transition-colors hover:bg-border-hairline active:scale-95"
              >
                −0,1
              </button>

              <div className="flex items-baseline justify-center gap-1">
                <span
                  data-testid="weight-stepper-value"
                  className="tabular-nums text-[34px] font-extrabold leading-none tracking-tight text-text-primary"
                >
                  {formatKgEs(weightKg)}
                </span>
                <span className="text-[16px] font-medium text-text-muted">kg</span>
              </div>

              <button
                type="button"
                aria-label="Sumar 0,1 kg"
                onClick={() => adjustWeight(0.1)}
                className="flex h-11 w-14 items-center justify-center rounded-[14px] bg-surface-subtle text-[15px] font-bold text-text-primary transition-colors hover:bg-border-hairline active:scale-95"
              >
                +0,1
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-center gap-2">
              <button
                type="button"
                aria-label="Restar 0,5 kg"
                onClick={() => adjustWeight(-0.5)}
                className="hit-area relative rounded-full bg-surface-subtle px-3 py-1 text-[11.5px] font-semibold text-text-secondary hover:bg-border-hairline"
              >
                −0,5 kg
              </button>
              <button
                type="button"
                aria-label="Sumar 0,5 kg"
                onClick={() => adjustWeight(0.5)}
                className="hit-area relative rounded-full bg-surface-subtle px-3 py-1 text-[11.5px] font-semibold text-text-secondary hover:bg-border-hairline"
              >
                +0,5 kg
              </button>
            </div>
          </div>

          {/* Metadata & sync options card */}
          <div className="divide-y divide-border-hairline rounded-[22px] bg-surface-card px-4">
            <div className="flex items-center justify-between py-3">
              <span className="text-[13.5px] font-medium text-text-primary">Fecha</span>
              <span className="text-[13px] font-semibold text-domain-running-ink">
                Hoy, {formatDayMonthShortEs(displayTodayIso)} · {weighInTime}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-[13.5px] font-medium text-text-primary">% Grasa corporal</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Restar 0,1 % grasa corporal"
                  onClick={() => adjustFat(-0.1)}
                  className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[14px] font-bold text-text-primary hover:bg-border-hairline"
                >
                  −
                </button>
                <span className="tabular-nums w-12 text-center text-[13px] font-bold text-text-primary">
                  {formatKgEs(bodyFatPct)} %
                </span>
                <button
                  type="button"
                  aria-label="Sumar 0,1 % grasa corporal"
                  onClick={() => adjustFat(0.1)}
                  className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[14px] font-bold text-text-primary hover:bg-border-hairline"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="text-[13.5px] font-medium text-text-primary">
                Sincronizar Apple Salud
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={syncAppleHealth}
                aria-label="Sincronizar con Apple Salud"
                onClick={() => setSyncAppleHealth((prev) => !prev)}
                className={`hit-area relative h-[28px] w-[46px] rounded-full transition-colors ${
                  syncAppleHealth ? "bg-domain-nutrition" : "bg-border-hairline"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-surface-card shadow-xs transition-transform ${
                    syncAppleHealth ? "left-[20px]" : "left-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="w-full rounded-[16px] bg-domain-running-ink py-3.5 text-[15px] font-semibold text-surface-card shadow-[0_6px_16px_rgba(0,102,219,0.28)] transition-opacity hover:opacity-95 active:scale-[0.99]"
          >
            Guardar peso
          </button>
        </div>
      </div>
    </div>
  );
}
