import { useState } from "react";
import {
  ALTERNATIVE_ACTIVITY_OPTIONS,
  type AlternativeActivityId,
  type AlternativeActivitySubmission,
  type AlternativeEffortLevel,
  MOBILE_AI_NOTICE,
} from "../types";
import { useModalA11y } from "../useModalA11y";
import { AGAINST_RECOMMENDATION_LABEL } from "./briefingModel";

interface AlternativeActivityModalProps {
  safetyCapTitle: string;
  hasSafetyVeto: boolean;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onSave: (submission: AlternativeActivitySubmission) => void;
  onCancel: () => void;
}

const EFFORT_LEVELS: ReadonlyArray<{
  id: AlternativeEffortLevel;
  label: string;
  highEffort: boolean;
}> = [
  { id: "suave", label: "Suave", highEffort: false },
  { id: "medio", label: "Medio", highEffort: false },
  { id: "exigente", label: "Exigente", highEffort: true },
  { id: "maximo", label: "Máximo", highEffort: true },
];

const DEFAULT_DURATION_BY_ACTIVITY: Record<AlternativeActivityId, number> = {
  total_rest: 0,
  mobility_20: 20,
  easy_walk_20: 25,
  easy_run_z2_30: 30,
  gym_light_35: 35,
};

const SUMMARY_ACTIVITY_LABEL: Record<AlternativeActivityId, string> = {
  total_rest: "Descanso",
  mobility_20: "Movilidad",
  easy_walk_20: "Caminata",
  easy_run_z2_30: "Carrera",
  gym_light_35: "Gimnasio",
};

const EFFORT_LABELS: Record<AlternativeEffortLevel, string> = {
  suave: "Suave",
  medio: "Medio",
  exigente: "Exigente",
  maximo: "Máximo",
};

const MIN_DISTANCE_KM = 0;
const MAX_DISTANCE_KM = 50;
const DISTANCE_STEP_KM = 0.5;
const DEFAULT_RUN_DISTANCE_KM = 5.5;

function clampDistanceKm(value: number): number {
  const clamped = Math.max(MIN_DISTANCE_KM, Math.min(MAX_DISTANCE_KM, value));
  return Math.round(clamped / DISTANCE_STEP_KM) * DISTANCE_STEP_KM;
}

function formatDistanceKm(km: number): string {
  return `${new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(km)} km`;
}

function formatConfirmationSummary(
  activityId: AlternativeActivityId,
  durationMin: number,
  distanceKm: number | null,
  effort: AlternativeEffortLevel,
): string {
  const parts = [SUMMARY_ACTIVITY_LABEL[activityId], `${durationMin} min`];
  if (activityId === "easy_run_z2_30" && distanceKm !== null && distanceKm > 0) {
    parts.push(formatDistanceKm(distanceKm));
  }
  parts.push(`Esfuerzo ${EFFORT_LABELS[effort]}`);
  return parts.join(" · ");
}

export function AlternativeActivityModal({
  safetyCapTitle,
  hasSafetyVeto,
  isSubmitting = false,
  errorMessage = null,
  onSave,
  onCancel,
}: AlternativeActivityModalProps) {
  const dialogRef = useModalA11y<HTMLDivElement>(onCancel);
  const [selectedId, setSelectedId] = useState<AlternativeActivityId | null>(null);
  const [durationMin, setDurationMin] = useState<number>(30);
  const [distanceKm, setDistanceKm] = useState<number>(DEFAULT_RUN_DISTANCE_KM);
  const [effort, setEffort] = useState<AlternativeEffortLevel>("suave");

  const selectedOption = ALTERNATIVE_ACTIVITY_OPTIONS.find((option) => option.id === selectedId);
  const showDistance = selectedId === "easy_run_z2_30";
  const selectedIsAgainst = Boolean(hasSafetyVeto && selectedOption?.againstVeto);
  const summaryLine = selectedId
    ? formatConfirmationSummary(selectedId, durationMin, showDistance ? distanceKm : null, effort)
    : null;

  const handleSelectOption = (id: AlternativeActivityId) => {
    setSelectedId(id);
    setDurationMin(DEFAULT_DURATION_BY_ACTIVITY[id]);
    if (id === "easy_run_z2_30") {
      setDistanceKm(DEFAULT_RUN_DISTANCE_KM);
    }
    const opt = ALTERNATIVE_ACTIVITY_OPTIONS.find((item) => item.id === id);
    if (opt?.againstVeto) {
      setEffort("exigente");
    } else if (id === "total_rest") {
      setEffort("suave");
    } else if (id === "easy_run_z2_30") {
      setEffort("medio");
    } else {
      setEffort("suave");
    }
  };

  const handleSave = () => {
    if (!selectedId || isSubmitting) return;
    onSave({
      activityId: selectedId,
      durationMin,
      effort,
    });
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/40">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="alternative-activity-title"
        data-testid="modal-registrar-alternativa"
        className="flex max-h-[93%] flex-col overflow-hidden rounded-t-[32px] bg-surface-canvas shadow-[0_-12px_36px_rgba(28,28,30,0.18)]"
      >
        <div className="shrink-0 px-4 pt-2.5 pb-2">
          {/* iOS Drag Handle */}
          <div className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-[#C7C7CC]" aria-hidden="true" />

          {/* Sheet Header matching Modal_Registrar_Alternativa.png */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onCancel}
              className="text-[14.5px] font-medium text-domain-running-ink transition-opacity hover:opacity-80"
            >
              Cancelar
            </button>
            <h2
              id="alternative-activity-title"
              className="text-[15.5px] font-bold text-text-primary"
            >
              Registrar otra actividad
            </h2>
            <button
              type="button"
              onClick={handleSave}
              disabled={!selectedId || isSubmitting}
              aria-busy={isSubmitting || undefined}
              className="text-[14.5px] font-semibold text-domain-running-ink transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSubmitting ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 pb-2">
          {/* Red safety limit banner */}
          {hasSafetyVeto && (
            <div className="rounded-[16px] border border-[#F5C2C0] bg-[#FCECEB] px-3.5 py-2">
              <p className="text-[12px] font-bold text-[#C41C16]">
                Se mantiene el límite de seguridad
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-text-secondary">
                No prescribimos por encima de {safetyCapTitle}, pero puedes registrar lo que hagas
                para alimentar tu carga de mañana.
              </p>
            </div>
          )}

          {/* Closed Activity Cards (2-column grid matching Penpot, zero free text) */}
          <fieldset className="rounded-[20px] border border-[#3C3C43]/[0.08] bg-white p-3 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <legend className="sr-only">Tipo de actividad</legend>
            <p className="mb-2 text-[13px] font-bold text-text-primary">Tipo de actividad</p>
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
                        ? "border-domain-running bg-[#EAF3FF] text-domain-running-ink"
                        : "border-transparent bg-[#F5F5F9] text-text-primary hover:bg-[#EBEBF0]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[12px] font-semibold leading-tight">
                        {option.label}
                      </span>
                      <span className="shrink-0 text-[10.5px] font-medium text-text-muted">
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

          {/* Closed Duration Stepper & Perceived Effort Chips matching Penpot */}
          <section className="space-y-2.5 rounded-[20px] border border-[#3C3C43]/[0.08] bg-white p-3 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-text-primary">Duración</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Restar 5 minutos"
                  disabled={durationMin <= 0 || isSubmitting}
                  onClick={() => setDurationMin((prev) => Math.max(0, prev - 5))}
                  className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[15px] font-semibold text-text-primary hover:bg-border-hairline disabled:cursor-not-allowed disabled:opacity-40"
                >
                  −
                </button>
                <span
                  data-testid="alternative-duration-value"
                  className="w-[52px] text-center text-[13.5px] font-bold tabular-nums text-domain-running-ink"
                >
                  {durationMin} min
                </span>
                <button
                  type="button"
                  aria-label="Sumar 5 minutos"
                  disabled={durationMin >= 120 || isSubmitting}
                  onClick={() => setDurationMin((prev) => Math.min(120, prev + 5))}
                  className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[15px] font-semibold text-text-primary hover:bg-border-hairline disabled:cursor-not-allowed disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>

            {showDistance && (
              <>
                <div className="h-px bg-border-hairline" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-text-primary">Distancia</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Restar 0,5 km"
                      disabled={distanceKm <= MIN_DISTANCE_KM || isSubmitting}
                      onClick={() =>
                        setDistanceKm((prev) => clampDistanceKm(prev - DISTANCE_STEP_KM))
                      }
                      className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[15px] font-semibold text-text-primary hover:bg-border-hairline disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      −
                    </button>
                    <span
                      data-testid="alternative-distance-value"
                      className="w-[56px] text-center text-[13.5px] font-bold tabular-nums text-domain-running-ink"
                    >
                      {formatDistanceKm(distanceKm)}
                    </span>
                    <button
                      type="button"
                      aria-label="Sumar 0,5 km"
                      disabled={distanceKm >= MAX_DISTANCE_KM || isSubmitting}
                      onClick={() =>
                        setDistanceKm((prev) => clampDistanceKm(prev + DISTANCE_STEP_KM))
                      }
                      className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[15px] font-semibold text-text-primary hover:bg-border-hairline disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="h-px bg-border-hairline" />

            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold text-text-secondary">Esfuerzo percibido</p>
              <div className="grid grid-cols-4 gap-1.5">
                {EFFORT_LEVELS.map((lvl) => {
                  const isActive = effort === lvl.id;
                  const activeClass = lvl.highEffort
                    ? "border-domain-strength bg-[#FFF7ED] text-domain-strength-ink font-bold"
                    : "border-domain-running bg-[#EAF3FF] text-domain-running-ink font-bold";
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setEffort(lvl.id)}
                      className={`rounded-full border py-1 text-[11px] transition-colors ${
                        isActive
                          ? activeClass
                          : "border-transparent bg-[#F5F5F9] font-medium text-text-secondary hover:bg-[#EBEBF0]"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Honest Blue Feedback Banner matching Modal_Registrar_Alternativa.png */}
          {selectedOption && summaryLine && (
            <div className="space-y-1 rounded-[16px] bg-[#EAF3FF] px-3.5 py-2.5">
              <p className="text-[11.5px] font-bold text-domain-running-ink">
                {selectedIsAgainst
                  ? `Se marcará como «${AGAINST_RECOMMENDATION_LABEL}».`
                  : "Dentro del límite de seguridad de hoy."}
              </p>
              <p
                data-testid="alternative-summary-line"
                className="text-[11.5px] font-bold text-text-primary"
              >
                Resumen: {summaryLine}
              </p>
              <p className="text-[10.5px] font-medium text-domain-running-ink/85">
                Tu plan guardado no cambia · Mañana se recalcula con este dato.
              </p>
            </div>
          )}

          {/* Honest Spanish API error card with retry — never fabricates a saved log */}
          {errorMessage && (
            <div
              role="alert"
              data-testid="daily-decision-modal-error"
              className="space-y-2 rounded-[16px] border border-[#F3B6BE] bg-[#FDECEC] px-3.5 py-2.5 text-left"
            >
              <p className="text-[12px] font-bold text-macro-protein">
                No se pudo guardar el registro
              </p>
              <p className="text-[11.5px] leading-snug text-text-primary">{errorMessage}</p>
              <p className="text-[10.5px] leading-snug text-text-secondary">
                No se ha guardado ningún registro provisional sin respuesta del servidor.
              </p>
              <button
                type="button"
                disabled={!selectedId || isSubmitting}
                aria-busy={isSubmitting || undefined}
                onClick={handleSave}
                className="min-h-[44px] w-full rounded-full bg-macro-protein py-2 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isSubmitting ? "Reintentando…" : "Reintentar"}
              </button>
            </div>
          )}
        </div>

        <div className="shrink-0 space-y-2 border-t border-border-hairline/70 bg-surface-canvas px-4 pt-2 pb-4">
          <p className="text-center text-[10.5px] text-text-muted">{MOBILE_AI_NOTICE}</p>
          {!errorMessage && (
            <button
              type="button"
              onClick={handleSave}
              disabled={!selectedId || isSubmitting}
              aria-busy={isSubmitting || undefined}
              className="h-[48px] w-full rounded-full bg-domain-running-ink text-[15.5px] font-semibold text-white transition-opacity hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSubmitting ? "Guardando…" : "Guardar registro"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
