import { useState } from "react";
import {
  ALTERNATIVE_ACTIVITY_OPTIONS,
  ALTERNATIVE_DISTANCE_MAX,
  ALTERNATIVE_DISTANCE_MIN,
  ALTERNATIVE_DISTANCE_STEP,
  ALTERNATIVE_DURATION_MAX,
  ALTERNATIVE_DURATION_MIN,
  ALTERNATIVE_DURATION_STEP,
  ALTERNATIVE_EFFORT_OPTIONS,
  type AlternativeActivityId,
  type AlternativeActivityLogPayload,
  type AlternativeEffortLevel,
  clampAlternativeDistance,
  clampAlternativeDuration,
  formatAlternativeDistanceKm,
  formatAlternativeSummary,
  isAlternativeAgainstRecommendation,
  MOBILE_AI_NOTICE,
} from "../types";
import { AGAINST_RECOMMENDATION_LABEL } from "./briefingModel";

interface AlternativeActivityModalProps {
  safetyCapTitle: string;
  hasSafetyVeto: boolean;
  onSave: (payload: AlternativeActivityLogPayload) => void;
  onCancel: () => void;
}

export function AlternativeActivityModal({
  safetyCapTitle,
  hasSafetyVeto,
  onSave,
  onCancel,
}: AlternativeActivityModalProps) {
  const [selectedId, setSelectedId] = useState<AlternativeActivityId | null>(null);
  const [durationMin, setDurationMin] = useState<number>(30);
  const [distanceKm, setDistanceKm] = useState<number>(5.5);
  const [effort, setEffort] = useState<AlternativeEffortLevel>("suave");

  const selectedOption = ALTERNATIVE_ACTIVITY_OPTIONS.find((option) => option.id === selectedId);
  const showDistance = Boolean(selectedOption?.supportsDistance);

  const currentPayload: AlternativeActivityLogPayload | null = selectedId
    ? {
        activityId: selectedId,
        durationMin,
        distanceKm: showDistance ? distanceKm : null,
        effort,
      }
    : null;

  const selectedIsAgainst = currentPayload
    ? isAlternativeAgainstRecommendation(hasSafetyVeto, currentPayload)
    : false;
  const summaryLine = currentPayload ? formatAlternativeSummary(currentPayload) : null;

  const handleSelectOption = (id: AlternativeActivityId) => {
    const opt = ALTERNATIVE_ACTIVITY_OPTIONS.find((item) => item.id === id);
    if (!opt) return;

    setSelectedId(id);
    setDurationMin(opt.defaultDurationMin);
    if (opt.supportsDistance && opt.defaultDistanceKm != null) {
      setDistanceKm(opt.defaultDistanceKm);
    }
    if (opt.againstVeto) {
      setEffort("exigente");
    } else if (id === "total_rest") {
      setEffort("suave");
    }
  };

  const handleSave = () => {
    if (currentPayload) {
      onSave(currentPayload);
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end bg-[#1C1C1E]/35 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="alternative-activity-title"
        data-testid="modal-registrar-alternativa"
        className="flex max-h-[93%] flex-col overflow-hidden rounded-t-[32px] bg-[#F2F2F7] shadow-[0_-12px_36px_rgba(28,28,30,0.18)]"
      >
        <div className="shrink-0 px-4 pt-2.5 pb-2">
          {/* iOS Drag Handle */}
          <div className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-[#C7C7CC]" aria-hidden="true" />

          {/* Sheet Header matching Modal_Registrar_Alternativa.png */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onCancel}
              className="text-[14.5px] font-medium text-[#0066DB] transition-opacity hover:opacity-80"
            >
              Cancelar
            </button>
            <h2 id="alternative-activity-title" className="text-[15.5px] font-bold text-[#1C1C1E]">
              Registrar otra actividad
            </h2>
            <button
              type="button"
              onClick={handleSave}
              disabled={!selectedId}
              className="text-[14.5px] font-semibold text-[#0066DB] transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Guardar
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 pb-2">
          {/* Red safety limit banner */}
          {hasSafetyVeto && (
            <div className="rounded-[16px] border border-[#F5C2C0] bg-[#FCECEB] px-3.5 py-2">
              <p className="text-[12px] font-bold text-[#C41C16]">
                Se mantiene el límite de seguridad
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#5A5A60]">
                No prescribimos por encima de {safetyCapTitle}, pero puedes registrar lo que hagas
                para alimentar tu carga de mañana.
              </p>
            </div>
          )}

          {/* Closed Activity Cards (2-column grid matching Penpot, zero free text) */}
          <fieldset className="rounded-[20px] border border-[#3C3C43]/[0.08] bg-white p-3 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <legend className="sr-only">Tipo de actividad</legend>
            <p className="mb-2 text-[13px] font-bold text-[#1C1C1E]">Tipo de actividad</p>
            <div className="grid grid-cols-2 gap-1.5">
              {ALTERNATIVE_ACTIVITY_OPTIONS.map((option) => {
                const isSelected = option.id === selectedId;
                const isAgainst = option.againstVeto && hasSafetyVeto;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectOption(option.id)}
                    className={`flex flex-col justify-between rounded-[13px] border px-2.5 py-2 text-left transition-colors ${
                      option.id === "gym_light_35" ? "col-span-2" : ""
                    } ${
                      isSelected
                        ? "border-[#007AFF] bg-[#EAF3FF] text-[#0066DB]"
                        : "border-transparent bg-[#F5F5F9] text-[#1C1C1E] hover:bg-[#EBEBF0]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[12px] font-semibold leading-tight">
                        {option.label}
                      </span>
                      <span className="shrink-0 text-[10.5px] font-medium text-[#6C6C72]">
                        {option.durationLabel}
                      </span>
                    </div>
                    {isAgainst && (
                      <span className="mt-0.5 text-[10px] font-semibold text-[#C41C16]">
                        {AGAINST_RECOMMENDATION_LABEL} · Por encima del límite
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Closed Duration / Distance Steppers & Perceived Effort Chips matching Penpot */}
          <section className="space-y-2.5 rounded-[20px] border border-[#3C3C43]/[0.08] bg-white p-3 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[#1C1C1E]">Duración</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Restar 5 minutos"
                  disabled={durationMin <= ALTERNATIVE_DURATION_MIN}
                  onClick={() =>
                    setDurationMin((prev) =>
                      clampAlternativeDuration(prev - ALTERNATIVE_DURATION_STEP),
                    )
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEFF4] text-[15px] font-semibold text-[#1C1C1E] hover:bg-[#E5E5EA] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  −
                </button>
                <span
                  data-testid="alternative-duration-value"
                  className="w-[56px] text-center text-[13.5px] font-bold tabular-nums text-[#0066DB]"
                >
                  {durationMin} min
                </span>
                <button
                  type="button"
                  aria-label="Sumar 5 minutos"
                  disabled={durationMin >= ALTERNATIVE_DURATION_MAX}
                  onClick={() =>
                    setDurationMin((prev) =>
                      clampAlternativeDuration(prev + ALTERNATIVE_DURATION_STEP),
                    )
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEFF4] text-[15px] font-semibold text-[#1C1C1E] hover:bg-[#E5E5EA] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>

            {showDistance && (
              <>
                <div className="h-px bg-[#E5E5EA]" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#1C1C1E]">Distancia</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Restar 0,5 km"
                      disabled={distanceKm <= ALTERNATIVE_DISTANCE_MIN}
                      onClick={() =>
                        setDistanceKm((prev) =>
                          clampAlternativeDistance(prev - ALTERNATIVE_DISTANCE_STEP),
                        )
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEFF4] text-[15px] font-semibold text-[#1C1C1E] hover:bg-[#E5E5EA] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      −
                    </button>
                    <span
                      data-testid="alternative-distance-value"
                      className="w-[56px] text-center text-[13.5px] font-bold tabular-nums text-[#0066DB]"
                    >
                      {formatAlternativeDistanceKm(distanceKm)}
                    </span>
                    <button
                      type="button"
                      aria-label="Sumar 0,5 km"
                      disabled={distanceKm >= ALTERNATIVE_DISTANCE_MAX}
                      onClick={() =>
                        setDistanceKm((prev) =>
                          clampAlternativeDistance(prev + ALTERNATIVE_DISTANCE_STEP),
                        )
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEFF4] text-[15px] font-semibold text-[#1C1C1E] hover:bg-[#E5E5EA] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="h-px bg-[#E5E5EA]" />

            <fieldset className="space-y-1.5 border-0 p-0">
              <legend className="text-[12px] font-semibold text-[#5A5A60]">
                Esfuerzo percibido
              </legend>
              <div className="grid grid-cols-4 gap-1.5">
                {ALTERNATIVE_EFFORT_OPTIONS.map((lvl) => {
                  const isActive = effort === lvl.id;
                  const activeClass = lvl.highEffort
                    ? "border-[#E06500] bg-[#FFF7ED] text-[#B54708] font-bold"
                    : "border-[#007AFF] bg-[#EAF3FF] text-[#0066DB] font-bold";
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setEffort(lvl.id)}
                      className={`rounded-full border py-1 text-[11px] transition-colors ${
                        isActive
                          ? activeClass
                          : "border-transparent bg-[#F5F5F9] font-medium text-[#5A5A60] hover:bg-[#EBEBF0]"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </section>

          {/* Honest Blue Feedback Banner matching Modal_Registrar_Alternativa.png */}
          {selectedOption && summaryLine && (
            <div className="space-y-1 rounded-[16px] bg-[#EAF3FF] px-3.5 py-2.5">
              <p className="text-[12px] font-bold text-[#0066DB]">
                {selectedIsAgainst
                  ? `Se marcará como «${AGAINST_RECOMMENDATION_LABEL}».`
                  : "Dentro del límite de seguridad de hoy."}
              </p>
              <p
                data-testid="alternative-summary-line"
                className="text-[11.5px] font-bold text-[#1C1C1E]"
              >
                Resumen: {summaryLine}
              </p>
              <p className="text-[10.5px] font-medium text-[#0066DB]/85">
                Tu plan guardado no cambia · Mañana se recalcula con este dato.
              </p>
            </div>
          )}
        </div>

        <div className="shrink-0 space-y-2 border-t border-[#E5E5EA]/70 bg-[#F2F2F7] px-4 pt-2 pb-4">
          <p className="text-center text-[10.5px] text-[#6C6C72]">{MOBILE_AI_NOTICE}</p>
          <button
            type="button"
            onClick={handleSave}
            disabled={!selectedId}
            className="h-[48px] w-full rounded-full bg-[#0066DB] text-[15.5px] font-semibold text-white transition-opacity hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Guardar registro
          </button>
        </div>
      </div>
    </div>
  );
}
