import type { DailyPrescription, SafetyFlag } from "../api/client";

export const AI_NOTICE = "Generado por IA · Orientación deportiva, no consejo médico";
export const GUARDRAIL_NOTICE =
  "Tus métricas de recuperación o de carga han limitado la sesión de hoy por seguridad.";

export const FALLBACK_NOTICE =
  "La respuesta del modelo no superó las comprobaciones, así que esta sesión se ha generado con reglas fijas.";

/** REDS_FLOOR only bounds the energy budget, never the training session. */
const NUTRITION_ONLY_FLAGS: ReadonlySet<SafetyFlag> = new Set(["REDS_FLOOR"]);

/** True only when a safety flag changed the session; a kept plan is not restricted. */
function isRestrictedBySafety({ decision_status, safety_flags }: DailyPrescription): boolean {
  return (
    decision_status !== "maintain_plan" &&
    safety_flags.some((flag) => !NUTRITION_ONLY_FLAGS.has(flag))
  );
}

/** Rest already prescribed: there is no session to accept or postpone (CU-05). */
export function isRestDay(prescription: DailyPrescription | null): boolean {
  return prescription?.decision_status === "rest" && prescription.duration_min === 0;
}

interface CoachCardProps {
  prescription: DailyPrescription | null;
  isLoading: boolean;
  isRestMode: boolean;
  isAccepted: boolean;
  isRecalculating: boolean;
  onAccept: () => void;
  onPostpone: () => void;
  onRestore: () => void;
  onOpenEvidence: () => void;
}

const SOURCE_LABELS: Record<DailyPrescription["source_mode"], string> = {
  precalculated: "Demo RAG",
  live_byok: "Live (BYOK)",
  live_server: "Live (Mistral UE)",
};

const DECISION_LABELS: Record<DailyPrescription["decision_status"], string> = {
  maintain_plan: "Plan mantenido",
  modify_intensity: "Intensidad modulada",
  active_recovery: "Recuperación activa",
  rest: "Descanso prescrito",
};

export function CoachCard({
  prescription,
  isLoading,
  isRestMode,
  isAccepted,
  isRecalculating,
  onAccept,
  onPostpone,
  onRestore,
  onOpenEvidence,
}: CoachCardProps) {
  if (!prescription) {
    return (
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-6 shadow-xs">
        <p className="text-sm text-text-secondary">
          {isLoading
            ? "Cargando prescripción del Coach IA..."
            : "Este perfil no tiene una prescripción precalculada."}
        </p>
        <p className="mt-3 text-xs text-text-muted">{AI_NOTICE}</p>
      </section>
    );
  }

  const hasGuardrail = isRestrictedBySafety(prescription);

  return (
    <section
      aria-label="Prescripción del Coach IA"
      className="rounded-[22px] border border-border-hairline bg-surface-card p-6 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-domain-running-ink">
            Coach IA · {SOURCE_LABELS[prescription.source_mode]}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              hasGuardrail
                ? "bg-amber-50 text-domain-strength-ink"
                : "bg-emerald-50 text-domain-nutrition-ink"
            }`}
          >
            {isRestMode ? "Día de descanso" : DECISION_LABELS[prescription.decision_status]}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenEvidence}
          className="rounded-xl border border-border-hairline bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-domain-running-ink transition-colors hover:bg-border-hairline/60"
        >
          Ver evidencia utilizada ({prescription.citations.length})
        </button>
      </div>

      {hasGuardrail && !isRestMode && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-domain-strength-ink">
          <span className="font-semibold">Guardrail deportivo activo:</span> {GUARDRAIL_NOTICE}
        </div>
      )}

      {prescription.from_fallback && !isRestMode && (
        <div className="mb-4 rounded-2xl border border-border-hairline bg-surface-subtle px-4 py-3 text-xs text-text-secondary">
          <span className="font-semibold text-text-primary">Sesión de respaldo:</span>{" "}
          {FALLBACK_NOTICE}
        </div>
      )}

      <h2 className="text-xl font-semibold tracking-tight text-text-primary">
        {isRestMode ? "Día de descanso total" : prescription.session_title}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
        {isRestMode
          ? "Hoy pasas a descanso total: las calorías y los carbohidratos se han recalculado sin entrenamiento. El cambio no se guarda y puedes deshacerlo."
          : prescription.coach_rationale}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-4">
        <p className="text-xs font-medium text-text-muted">{AI_NOTICE}</p>

        <div className="flex flex-wrap items-center gap-2">
          {isRestMode ? (
            <button
              type="button"
              disabled={isRecalculating}
              onClick={onRestore}
              className="rounded-xl bg-domain-running-ink px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isRecalculating ? "Restaurando..." : "Restaurar sesión"}
            </button>
          ) : isRestDay(prescription) ? null : (
            <>
              <button
                type="button"
                disabled={isRecalculating}
                onClick={onPostpone}
                className="rounded-xl border border-border-hairline bg-surface-subtle px-4 py-2 text-xs font-semibold text-text-primary transition-colors hover:bg-border-hairline/70 disabled:opacity-50"
              >
                {isRecalculating ? "Recalculando..." : "Posponer / Descanso"}
              </button>
              <button
                type="button"
                onClick={onAccept}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors ${
                  isAccepted ? "bg-domain-nutrition-ink" : "bg-domain-running-ink hover:opacity-90"
                }`}
              >
                {isAccepted ? "Sesión aceptada" : "Aceptar sesión"}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
