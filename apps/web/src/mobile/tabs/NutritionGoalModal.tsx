import { useState } from "react";
import { computeNutritionForGoal, NUTRITION_GOAL_CONFIG, useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE, type NutritionGoalMode } from "../types";
import { useModalA11y } from "../useModalA11y";
import { formatNumberEs } from "./tabShared";

const GOAL_MODES: readonly NutritionGoalMode[] = ["cut", "maintain", "bulk"];

export function NutritionGoalModal({ onClose }: { onClose: () => void }) {
  const dialogRef = useModalA11y<HTMLDivElement>(onClose);
  const { state, updateNutritionGoal } = useMockStore();
  const [selectedMode, setSelectedMode] = useState<NutritionGoalMode>(state.nutritionGoalMode);

  const preview = computeNutritionForGoal(state.baseNutrition, selectedMode);

  const handleSave = () => {
    updateNutritionGoal(selectedMode);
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
        aria-label="Meta nutricional"
        className="flex max-h-[92%] w-full flex-col overflow-hidden rounded-t-[32px] bg-surface-canvas pb-4 shadow-[0_-12px_36px_rgba(28,28,30,0.22)]"
      >
        <div className="shrink-0">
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
            <h2 className="text-[15.5px] font-bold text-text-primary">Meta nutricional</h2>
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
          <p className="text-[12px] font-medium text-text-secondary">
            Elige tu etapa nutricional actual. Las calorías y macros se adaptan automáticamente a tu
            carga de entrenamiento.
          </p>

          {/* 3 closed goal options */}
          <fieldset className="space-y-2 border-0 p-0">
            <legend className="sr-only">Etapa nutricional</legend>
            {GOAL_MODES.map((mode) => {
              const cfg = NUTRITION_GOAL_CONFIG[mode];
              const optionPreview = computeNutritionForGoal(state.baseNutrition, mode);
              const isSelected = selectedMode === mode;

              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedMode(mode)}
                  className={`w-full rounded-[18px] border p-3.5 text-left transition-all ${
                    isSelected
                      ? "border-domain-running-ink bg-domain-running/10 ring-1 ring-domain-running-ink/30"
                      : "border-border-hairline bg-surface-card hover:bg-surface-subtle/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-domain-running-ink bg-domain-running-ink"
                            : "border-text-tertiary bg-surface-card"
                        }`}
                        aria-hidden="true"
                      >
                        {isSelected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-surface-card" />
                        )}
                      </span>
                      <span className="text-[14.5px] font-bold text-text-primary">{cfg.label}</span>
                    </div>
                    <span className="tabular-nums rounded-full bg-surface-card px-2.5 py-0.5 text-[11.5px] font-semibold text-domain-nutrition-ink">
                      {formatNumberEs(optionPreview.kcalTarget)} kcal
                    </span>
                  </div>
                  <p className="mt-1 pl-6 text-[11.5px] leading-snug text-text-secondary">
                    {cfg.description}
                  </p>
                </button>
              );
            })}
          </fieldset>

          {/* Live preview card */}
          <div className="rounded-[20px] bg-surface-card p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-text-primary">
                Objetivo diario estimado
              </span>
              <span className="tabular-nums text-[15px] font-extrabold text-domain-nutrition-ink">
                {formatNumberEs(preview.kcalTarget)} kcal
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[12px] bg-surface-subtle py-2">
                <p className="text-[10.5px] font-semibold text-macro-protein">Proteína</p>
                <p className="tabular-nums mt-0.5 text-[14px] font-bold text-text-primary">
                  {preview.proteinG} g
                </p>
              </div>
              <div className="rounded-[12px] bg-surface-subtle py-2">
                <p className="text-[10.5px] font-semibold text-macro-carbs">Carbos</p>
                <p className="tabular-nums mt-0.5 text-[14px] font-bold text-text-primary">
                  {preview.carbsG} g
                </p>
              </div>
              <div className="rounded-[12px] bg-surface-subtle py-2">
                <p className="text-[10.5px] font-semibold text-macro-fat-ink">Grasas</p>
                <p className="tabular-nums mt-0.5 text-[14px] font-bold text-text-primary">
                  {preview.fatG} g
                </p>
              </div>
            </div>

            <p className="mt-2 text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="w-full rounded-[16px] bg-domain-running-ink py-3.5 text-[15px] font-semibold text-surface-card shadow-[0_6px_16px_rgba(0,102,219,0.28)] transition-opacity hover:opacity-95 active:scale-[0.99]"
          >
            Guardar meta nutricional
          </button>
        </div>
      </div>
    </div>
  );
}
