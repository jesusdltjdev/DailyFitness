import { useState } from "react";
import { computeNutritionForGoal, NUTRITION_GOAL_CONFIG, useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE, type NutritionGoalMode } from "../types";
import { formatNumberEs } from "./tabShared";

const GOAL_MODES: readonly NutritionGoalMode[] = ["cut", "maintain", "bulk"];

export function NutritionGoalModal({ onClose }: { onClose: () => void }) {
  const { state, updateNutritionGoal } = useMockStore();
  const [selectedMode, setSelectedMode] = useState<NutritionGoalMode>(state.nutritionGoalMode);

  const preview = computeNutritionForGoal(state.baseNutrition, selectedMode);

  const handleSave = () => {
    updateNutritionGoal(selectedMode);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-2 sm:items-center"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Meta nutricional"
        className="w-full max-w-[366px] rounded-[28px] bg-[#F2F2F7] pb-4 shadow-[0_24px_60px_rgba(28,28,30,0.28)]"
      >
        <div className="flex justify-center pt-2.5" aria-hidden="true">
          <div className="h-[5px] w-9 rounded-full bg-[#C7C7CC]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-hairline px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="text-[14.5px] font-medium text-[#005EC4] transition-opacity hover:opacity-75"
          >
            Cancelar
          </button>
          <h2 className="text-[15.5px] font-bold text-text-primary">Meta nutricional</h2>
          <button
            type="button"
            onClick={handleSave}
            className="text-[14.5px] font-semibold text-[#005EC4] transition-opacity hover:opacity-75"
          >
            Guardar
          </button>
        </div>

        <div className="space-y-3 px-4 pt-3.5">
          <p className="text-[12px] font-medium text-[#5A5A60]">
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
                      ? "border-[#0066DB] bg-[#EAF3FF]/65 ring-1 ring-[#0066DB]/30"
                      : "border-border-hairline bg-white hover:bg-surface-subtle/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          isSelected ? "border-[#0066DB] bg-[#0066DB]" : "border-[#C7C7CC] bg-white"
                        }`}
                        aria-hidden="true"
                      >
                        {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                      </span>
                      <span className="text-[14.5px] font-bold text-text-primary">{cfg.label}</span>
                    </div>
                    <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-[#157A34]">
                      {formatNumberEs(optionPreview.kcalTarget)} kcal
                    </span>
                  </div>
                  <p className="mt-1 pl-6 text-[11.5px] leading-snug text-[#5A5A60]">
                    {cfg.description}
                  </p>
                </button>
              );
            })}
          </fieldset>

          {/* Live preview card */}
          <div className="rounded-[20px] bg-white p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-text-primary">
                Objetivo diario estimado
              </span>
              <span className="tabular-nums text-[15px] font-extrabold text-[#157A34]">
                {formatNumberEs(preview.kcalTarget)} kcal
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[12px] bg-[#F5F5F9] py-2">
                <p className="text-[10.5px] font-semibold text-[#C41E16]">Proteína</p>
                <p className="tabular-nums mt-0.5 text-[14px] font-bold text-text-primary">
                  {preview.proteinG} g
                </p>
              </div>
              <div className="rounded-[12px] bg-[#F5F5F9] py-2">
                <p className="text-[10.5px] font-semibold text-[#157A34]">Carbos</p>
                <p className="tabular-nums mt-0.5 text-[14px] font-bold text-text-primary">
                  {preview.carbsG} g
                </p>
              </div>
              <div className="rounded-[12px] bg-[#F5F5F9] py-2">
                <p className="text-[10.5px] font-semibold text-[#9A6700]">Grasas</p>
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
            className="w-full rounded-[16px] bg-[#0066DB] py-3.5 text-[15px] font-semibold text-white shadow-[0_6px_16px_rgba(0,102,219,0.28)] transition-opacity hover:opacity-95 active:scale-[0.99]"
          >
            Guardar meta nutricional
          </button>
        </div>
      </div>
    </div>
  );
}
