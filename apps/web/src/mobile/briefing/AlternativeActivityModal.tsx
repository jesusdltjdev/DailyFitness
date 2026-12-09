import { useState } from "react";
import { ALTERNATIVE_ACTIVITY_OPTIONS, type AlternativeActivityId } from "../types";
import { AGAINST_RECOMMENDATION_LABEL } from "./briefingModel";

interface AlternativeActivityModalProps {
  safetyCapTitle: string;
  hasSafetyVeto: boolean;
  onSave: (activityId: AlternativeActivityId) => void;
  onCancel: () => void;
}

export function AlternativeActivityModal({
  safetyCapTitle,
  hasSafetyVeto,
  onSave,
  onCancel,
}: AlternativeActivityModalProps) {
  const [selectedId, setSelectedId] = useState<AlternativeActivityId | null>(null);
  const selectedOption = ALTERNATIVE_ACTIVITY_OPTIONS.find((option) => option.id === selectedId);
  const selectedIsAgainst = Boolean(selectedOption?.againstVeto && hasSafetyVeto);

  const handleSave = () => {
    if (selectedId) onSave(selectedId);
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end bg-[#1C1C1E]/35 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="alternative-activity-title"
        data-testid="modal-registrar-alternativa"
        className="flex max-h-[92%] flex-col gap-3 overflow-y-auto rounded-t-[32px] bg-surface-canvas px-4 pt-2.5 pb-5 shadow-[0_-12px_36px_rgba(28,28,30,0.18)]"
      >
        <div className="mx-auto h-[5px] w-9 rounded-full bg-[#D1D1D6]" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="text-[14px] font-medium text-domain-running-ink hover:opacity-80"
          >
            Cancelar
          </button>
          <h2 id="alternative-activity-title" className="text-[15px] font-bold text-text-primary">
            Registrar otra actividad
          </h2>
          <span className="w-[58px]" aria-hidden="true" />
        </div>

        {hasSafetyVeto && (
          <div className="rounded-[16px] border border-[#F5C2C0] bg-[#FDECEC] px-3.5 py-2.5">
            <p className="text-[12.5px] font-bold text-[#C41E16]">
              Se mantiene el límite de seguridad
            </p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-text-secondary">
              No prescribimos nada por encima de {safetyCapTitle}. Registra lo que hagas de verdad
              para alimentar tu recuperación de mañana.
            </p>
          </div>
        )}

        <fieldset className="space-y-2 rounded-[22px] bg-surface-card p-3.5">
          <legend className="sr-only">Tipo de actividad</legend>
          <p className="text-[13px] font-bold text-text-primary">¿Qué has hecho?</p>
          {ALTERNATIVE_ACTIVITY_OPTIONS.map((option) => {
            const isSelected = option.id === selectedId;
            const isAgainst = option.againstVeto && hasSafetyVeto;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedId(option.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-[14px] border px-3 py-2.5 text-left transition-colors ${
                  isSelected
                    ? "border-domain-running-ink bg-[#EAF3FF]"
                    : "border-transparent bg-surface-subtle hover:bg-[#E5E5EA]"
                }`}
              >
                <span className="flex flex-col">
                  <span className="text-[12.5px] font-semibold text-text-primary">
                    {option.label}
                  </span>
                  {isAgainst && (
                    <span className="text-[10.5px] font-semibold text-[#C41E16]">
                      {AGAINST_RECOMMENDATION_LABEL} · Por encima del límite
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-[11px] font-medium text-text-muted">
                  {option.durationLabel}
                </span>
              </button>
            );
          })}
        </fieldset>

        {selectedOption && (
          <div className="rounded-[16px] bg-[#EAF3FF] px-3.5 py-2.5">
            <p className="text-[12px] font-bold text-domain-running-ink">
              {selectedIsAgainst
                ? `Se marcará como «${AGAINST_RECOMMENDATION_LABEL}».`
                : "Dentro del límite de seguridad de hoy."}
            </p>
            <p className="mt-0.5 text-[11px] text-text-secondary">
              Tu plan guardado no cambia · Mañana se recalcula con este dato.
            </p>
          </div>
        )}

        <p className="text-center text-[10.5px] text-text-muted">
          Orientación deportiva, no consejo médico.
        </p>

        <button
          type="button"
          onClick={handleSave}
          disabled={!selectedId}
          className="w-full rounded-full bg-domain-running-ink py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Guardar registro
        </button>
      </div>
    </div>
  );
}
