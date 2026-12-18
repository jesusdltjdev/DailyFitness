import { PRESCRIPTION_NETWORK_ERROR_MESSAGE } from "../data";
import type { CoachPrescription } from "../types";

export interface CoachRecommendationCardProps {
  prescription: CoachPrescription | null;
  status: "idle" | "loading" | "ready" | "error";
  errorMessage: string | null;
  onOpenEvidence: () => void;
  onRetry: () => void;
}

function BookIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 5.5C4.5 4.4 5.4 3.5 6.5 3.5H11C12.1 3.5 13 4.4 13 5.5V19.5C13 18.7 12.3 18 11.5 18H6.5C5.4 18 4.5 18.9 4.5 20V5.5Z"
        stroke="var(--color-domain-running)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 5.5C19.5 4.4 18.6 3.5 17.5 3.5H13C11.9 3.5 11 4.4 11 5.5V19.5C11 18.7 11.7 18 12.5 18H17.5C18.6 18 19.5 18.9 19.5 20V5.5Z"
        stroke="var(--color-domain-running)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const CARD =
  "rounded-[22px] border border-border-hairline bg-surface-card p-3 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

function formatCitationCountLabel(count: number): string {
  if (count === 0) return "Sin citas";
  if (count === 1) return "1 fuente";
  return `${count} fuentes`;
}

export function CoachRecommendationCard({
  prescription,
  status,
  errorMessage,
  onOpenEvidence,
  onRetry,
}: CoachRecommendationCardProps) {
  if (status === "error") {
    return (
      <section
        role="alert"
        data-testid="coach-prescription-error"
        className="space-y-2 rounded-[22px] border border-macro-protein/30 bg-macro-protein/10 p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.045)]"
      >
        <p className="text-[13.5px] font-bold text-macro-protein">
          No se pudo cargar la recomendación del Coach
        </p>
        <p className="text-[12.5px] leading-snug text-text-primary">
          {errorMessage ?? PRESCRIPTION_NETWORK_ERROR_MESSAGE}
        </p>
        <p className="text-[11.5px] leading-snug text-text-secondary">
          No se ha mostrado evidencia ni recomendación inventada sin respuesta del servidor.
        </p>
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] rounded-full bg-macro-protein px-3 py-2 text-[12.5px] font-semibold text-surface-card transition-opacity hover:opacity-90 active:scale-[0.99]"
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={onOpenEvidence}
            className="min-h-[44px] rounded-full bg-surface-card px-3 py-2 text-[12.5px] font-semibold text-text-primary shadow-[0_1px_2px_rgba(28,28,30,0.08)] transition-colors hover:bg-surface-subtle"
          >
            Ver evidencia utilizada
          </button>
        </div>
      </section>
    );
  }

  if (status === "loading" || status === "idle" || !prescription) {
    return (
      <section
        data-testid="coach-recommendation-loading"
        aria-busy="true"
        className={`${CARD} space-y-2`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <BookIcon />
            <h3 className="text-[14px] font-semibold text-domain-running-ink">
              Recomendación del Coach
            </h3>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">Cargando…</span>
        </div>
        <p className="text-[12.5px] text-text-secondary">
          Consultando recomendación y evidencia científica…
        </p>
        <div className="space-y-1.5" aria-hidden="true">
          <div className="h-3.5 w-full animate-pulse rounded-full bg-surface-subtle" />
          <div className="h-3.5 w-4/5 animate-pulse rounded-full bg-surface-subtle" />
        </div>
      </section>
    );
  }

  const citationCount = prescription.citations.length;
  const metaLine =
    prescription.durationMin > 0
      ? `${prescription.durationMin} min · ${prescription.targetIntensity}`
      : prescription.targetIntensity;

  return (
    <section data-testid="coach-recommendation-card" className={`${CARD} space-y-2`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <BookIcon />
          <h3 className="text-[13.5px] font-semibold text-domain-running-ink">
            Recomendación del Coach
          </h3>
        </div>
        <span className="shrink-0 rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
          {formatCitationCountLabel(citationCount)}
        </span>
      </div>

      <div>
        <p className="text-[13.5px] font-bold leading-snug text-text-primary">
          {prescription.sessionTitle}
        </p>
        {metaLine && <p className="mt-0.5 text-[11px] font-medium text-text-muted">{metaLine}</p>}
      </div>

      <p className="text-[12px] leading-[1.38] text-text-secondary">
        {prescription.coachRationale}
      </p>

      <button
        type="button"
        data-tour="evidence"
        onClick={onOpenEvidence}
        className="min-h-[44px] w-full rounded-full bg-domain-running/10 px-4 py-2 text-[12.5px] font-semibold text-domain-running-ink transition-colors hover:bg-domain-running/15 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
      >
        Ver evidencia utilizada
      </button>
    </section>
  );
}
