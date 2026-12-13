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
        stroke="#007AFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 5.5C19.5 4.4 18.6 3.5 17.5 3.5H13C11.9 3.5 11 4.4 11 5.5V19.5C11 18.7 11.7 18 12.5 18H17.5C18.6 18 19.5 18.9 19.5 20V5.5Z"
        stroke="#007AFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const CARD =
  "rounded-[22px] border border-[#3C3C43]/[0.09] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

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
        className="space-y-2.5 rounded-[22px] border border-[#F3B6BE] bg-[#FDECEC] p-4 shadow-[0_2px_10px_rgba(28,28,30,0.045)]"
      >
        <p className="text-[13.5px] font-bold text-[#C41E16]">
          No se pudo cargar la recomendación del Coach
        </p>
        <p className="text-[12.5px] leading-snug text-[#1C1C1E]">
          {errorMessage ?? PRESCRIPTION_NETWORK_ERROR_MESSAGE}
        </p>
        <p className="text-[11.5px] leading-snug text-[#5A5A60]">
          No se ha mostrado evidencia ni recomendación inventada sin respuesta del servidor.
        </p>
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full bg-[#C41E16] px-3 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99]"
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={onOpenEvidence}
            className="rounded-full bg-white px-3 py-2 text-[13px] font-semibold text-[#1C1C1E] shadow-[0_1px_2px_rgba(28,28,30,0.08)] transition-colors hover:bg-[#F5F5F9]"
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
        className={`${CARD} space-y-2.5`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <BookIcon />
            <h3 className="text-[14px] font-semibold text-[#005EC4]">Recomendación del Coach</h3>
          </div>
          <span className="text-[11.5px] font-medium text-[#6C6C72]">Cargando…</span>
        </div>
        <p className="text-[12.5px] text-[#5A5A60]">
          Consultando recomendación y evidencia científica…
        </p>
        <div className="space-y-1.5" aria-hidden="true">
          <div className="h-3.5 w-full animate-pulse rounded-full bg-[#EFEFF4]" />
          <div className="h-3.5 w-4/5 animate-pulse rounded-full bg-[#EFEFF4]" />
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
    <section data-testid="coach-recommendation-card" className={`${CARD} space-y-2.5`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <BookIcon />
          <h3 className="text-[14px] font-semibold text-[#005EC4]">Recomendación del Coach</h3>
        </div>
        <span className="shrink-0 rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#005EC4]">
          {formatCitationCountLabel(citationCount)}
        </span>
      </div>

      <div>
        <p className="text-[14px] font-bold leading-snug text-[#1C1C1E]">
          {prescription.sessionTitle}
        </p>
        {metaLine && <p className="mt-0.5 text-[12px] font-medium text-[#6C6C72]">{metaLine}</p>}
      </div>

      <p className="text-[12.5px] leading-relaxed text-[#3A3A3C]">{prescription.coachRationale}</p>

      <button
        type="button"
        onClick={onOpenEvidence}
        className="w-full rounded-full bg-[#EAF3FF] px-4 py-2.5 text-[13.5px] font-semibold text-[#005EC4] transition-colors hover:bg-[#DCEBFF] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
      >
        Ver evidencia utilizada
      </button>
    </section>
  );
}
