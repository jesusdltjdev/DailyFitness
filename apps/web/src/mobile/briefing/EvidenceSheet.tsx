import {
  buildReferenceLink,
  collectUniqueReferences,
  PRESCRIPTION_NETWORK_ERROR_MESSAGE,
} from "../data";
import { type CoachPrescription, MOBILE_AI_NOTICE } from "../types";
import { useModalA11y } from "../useModalA11y";
import { collectEvidenceGlossary, formatEvidenceExcerpt } from "./evidencePlainText";

export interface EvidenceSheetProps {
  isOpen: boolean;
  status: "idle" | "loading" | "ready" | "error";
  prescription: CoachPrescription | null;
  errorMessage: string | null;
  onClose: () => void;
  onRetry: () => void;
}

const RELEVANCE_FORMAT = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Plain es-ES label for the retrieval similarity of a cited chunk (RF-10), e.g. "Relevancia 0,87". */
function formatRelevanceLabel(cosineSimilarity: number): string {
  return `Relevancia ${RELEVANCE_FORMAT.format(cosineSimilarity)}`;
}

const CARD =
  "rounded-[22px] border border-border-hairline bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]";

/**
 * 390-wide iOS bottom sheet displaying the RAG scientific evidence supporting
 * today's Coach prescription (CU-04, RF-10). DRAFT design matching the phone's
 * existing sheet style (Modal_Registrar_Alternativa / MonthlyPlanSheet).
 */
export function EvidenceSheet({
  isOpen,
  status,
  prescription,
  errorMessage,
  onClose,
  onRetry,
}: EvidenceSheetProps) {
  const dialogRef = useModalA11y<HTMLDivElement>(onClose, isOpen);

  if (!isOpen) return null;

  const citations = prescription?.citations ?? [];
  const glossary = status === "ready" ? collectEvidenceGlossary(citations) : [];
  const uniqueReferences = status === "ready" ? collectUniqueReferences(citations) : [];
  const aiNotice = prescription?.aiDisclaimer || MOBILE_AI_NOTICE;

  return (
    <div
      data-testid="evidence-sheet-backdrop"
      className="absolute inset-0 z-40 flex flex-col justify-end"
    >
      <button
        type="button"
        aria-label="Cerrar evidencia"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-text-primary/40"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="evidence-sheet-title"
        data-testid="evidence-sheet"
        className="relative z-10 flex max-h-[90%] flex-col overflow-hidden rounded-t-[32px] bg-surface-canvas shadow-[0_-12px_36px_rgba(28,28,30,0.18)]"
      >
        {/* Top Grabber & Header */}
        <div className="shrink-0 border-b border-border-hairline/80 px-4 pt-2.5 pb-3">
          <div className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-[#C7C7CC]" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="evidence-sheet-title"
                className="text-[17px] font-bold tracking-[-0.01em] text-text-primary"
              >
                Evidencia utilizada
              </h2>
              <p className="mt-0.5 text-[12px] leading-snug text-text-secondary">
                Estudios y criterios deportivos en los que se apoya la recomendación de hoy.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="hit-area relative shrink-0 rounded-full bg-border-hairline px-3 py-1.5 text-[13px] font-semibold text-text-primary transition-colors hover:bg-[#D1D1D6]"
            >
              Cerrar
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
          {status === "error" && (
            <section
              role="alert"
              data-testid="evidence-sheet-error"
              className="space-y-2.5 rounded-[20px] border border-[#F3B6BE] bg-[#FDECEC] p-4"
            >
              <p className="text-[14px] font-bold text-macro-protein">
                No se pudo cargar la evidencia científica
              </p>
              <p className="text-[12.5px] leading-snug text-text-primary">
                {errorMessage ?? PRESCRIPTION_NETWORK_ERROR_MESSAGE}
              </p>
              <p className="text-[11.5px] leading-snug text-text-secondary">
                No se ha mostrado evidencia inventada sin respuesta del servidor.
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] w-full rounded-full bg-macro-protein py-2.5 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99]"
              >
                Reintentar
              </button>
            </section>
          )}

          {(status === "loading" || status === "idle") && (
            <section
              data-testid="evidence-sheet-loading"
              aria-busy="true"
              className={`${CARD} space-y-2.5`}
            >
              <p className="text-[13px] font-semibold text-[#005EC4]">
                Cargando evidencia científica…
              </p>
              <div className="space-y-2" aria-hidden="true">
                <div className="h-4 w-3/4 animate-pulse rounded-full bg-border-hairline" />
                <div className="h-3.5 w-full animate-pulse rounded-full bg-[#F0F0F5]" />
                <div className="h-3.5 w-5/6 animate-pulse rounded-full bg-[#F0F0F5]" />
              </div>
            </section>
          )}

          {status === "ready" && citations.length === 0 && (
            <section data-testid="evidence-sheet-empty" className={`${CARD} space-y-1.5`}>
              <p className="text-[14px] font-semibold text-text-primary">
                No hay citas registradas para esta prescripción.
              </p>
              <p className="text-[12.5px] leading-snug text-text-secondary">
                La recomendación actual no incluye fragmentos científicos vinculados.
              </p>
            </section>
          )}

          {status === "ready" && citations.length > 0 && (
            <>
              <div className="space-y-2.5">
                {citations.map((citation) => {
                  const links = citation.references
                    .map((ref) => ({ ref, link: buildReferenceLink(ref) }))
                    .filter(
                      (
                        item,
                      ): item is {
                        ref: (typeof citation.references)[number];
                        link: NonNullable<ReturnType<typeof buildReferenceLink>>;
                      } => item.link !== null,
                    );

                  return (
                    <article
                      key={citation.chunk_id}
                      data-testid="evidence-citation-card"
                      data-chunk-id={citation.chunk_id}
                      data-rrf-score={citation.rrf_score}
                      className={`${CARD} space-y-1.5`}
                    >
                      <h3 className="text-[14px] font-bold leading-snug text-text-primary">
                        {citation.source_title}
                      </h3>
                      {citation.section_title && (
                        <p className="text-[11.5px] font-medium text-text-muted">
                          {citation.section_title}
                        </p>
                      )}
                      <p className="pt-0.5 text-[12.5px] leading-relaxed text-[#3A3A3C]">
                        {formatEvidenceExcerpt(citation.excerpt)}
                      </p>
                      {links.length > 0 && (
                        <div className="flex flex-wrap gap-x-1.5 gap-y-2 pt-1.5">
                          {links.map(({ ref, link }) => (
                            <a
                              key={`${citation.chunk_id}-${link.href}`}
                              href={link.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={ref.citation}
                              className="hit-area relative inline-flex items-center rounded-full bg-[#EAF3FF] px-2.5 py-1 text-[11px] font-semibold text-[#005EC4] underline-offset-2 transition-colors hover:bg-[#DCEBFF] hover:underline"
                            >
                              {link.label}
                            </a>
                          ))}
                        </div>
                      )}
                      <details
                        data-testid="evidence-technical-details"
                        className="group pt-1.5 text-[11.5px] text-text-secondary"
                      >
                        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-full py-1 font-semibold text-[#005EC4] [&::-webkit-details-marker]:hidden">
                          <span
                            aria-hidden="true"
                            className="inline-block transition-transform group-open:rotate-90"
                          >
                            ›
                          </span>
                          Detalles técnicos
                        </summary>
                        <dl className="mt-1 space-y-1 rounded-[12px] bg-surface-canvas px-2.5 py-2">
                          <div>
                            <dt className="font-semibold text-text-primary">
                              Identificador del fragmento
                            </dt>
                            <dd
                              data-testid="evidence-chunk-id"
                              className="mt-0.5 select-all break-all font-mono text-[10.5px] text-[#3A3A3C]"
                            >
                              {citation.chunk_id}
                            </dd>
                          </div>
                          <div>
                            <dt
                              data-testid="evidence-relevance"
                              className="font-semibold text-text-primary"
                            >
                              {formatRelevanceLabel(citation.cosine_similarity)}
                            </dt>
                            <dd className="mt-0.5 leading-snug">
                              Cuanto más cerca de 1, más se parece el fragmento a la consulta del
                              Coach.
                            </dd>
                          </div>
                        </dl>
                      </details>
                    </article>
                  );
                })}
              </div>

              {glossary.length > 0 && (
                <section data-testid="evidence-glossary" className={`${CARD} space-y-2.5`}>
                  <h3 className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-text-muted">
                    Qué significa cada término
                  </h3>
                  <dl className="divide-y divide-[#3C3C43]/[0.1] text-[12px] text-text-secondary">
                    {glossary.map((entry) => (
                      <div key={entry.key} className="py-2 first:pt-0 last:pb-0">
                        <dt className="font-semibold text-text-primary">{entry.label}</dt>
                        <dd className="mt-0.5 leading-relaxed">{entry.explanation}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {uniqueReferences.length > 0 && (
                <section data-testid="evidence-references" className={`${CARD} space-y-2`}>
                  <h3 className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-text-muted">
                    Referencias bibliográficas
                  </h3>
                  <ul className="space-y-2 text-[12px] leading-snug text-text-secondary">
                    {uniqueReferences.map((ref) => {
                      const link = buildReferenceLink(ref);
                      return (
                        <li key={ref.pmid || ref.doi || ref.citation} className="space-y-0.5">
                          <p>
                            {ref.pmid && (
                              <span className="font-semibold text-text-primary">
                                [PubMed {ref.pmid}]{" "}
                              </span>
                            )}
                            {ref.citation}
                          </p>
                          {link && (
                            <a
                              href={link.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hit-area relative inline-block text-[11.5px] font-semibold text-[#005EC4] underline-offset-2 hover:underline"
                            >
                              {link.label}
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer with Art. 50 EU AI Act Notice + Home Indicator */}
        <div className="shrink-0 border-t border-border-hairline/70 bg-surface-canvas px-4 pt-2.5 pb-3">
          <p className="text-center text-[10.5px] leading-[1.35] text-text-muted">{aiNotice}</p>
          <div className="mt-2.5 flex justify-center" aria-hidden="true">
            <div className="h-[4.5px] w-[134px] rounded-full bg-[#C7C7CC]" />
          </div>
        </div>
      </div>
    </div>
  );
}
