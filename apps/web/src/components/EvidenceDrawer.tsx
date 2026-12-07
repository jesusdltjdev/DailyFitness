import type { Citation } from "../api/client";
import { useModalDialog } from "../hooks/useModalDialog";

interface EvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  citations: Citation[];
}

export function EvidenceDrawer({ isOpen, onClose, citations }: EvidenceDrawerProps) {
  const dialogRef = useModalDialog(isOpen, onClose);
  if (!isOpen) return null;
  // Several chunks can cite the same paper: list each one once.
  const references = [
    ...new Map(citations.flatMap((c) => c.references).map((ref) => [ref.pmid, ref])).values(),
  ];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Evidencia científica utilizada"
      className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[2px]"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-border-hairline bg-surface-card p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-border-hairline pb-4">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Evidencia utilizada (CU-04)</h2>
            <p className="text-xs text-text-secondary">
              Chunks recuperados de pgvector (HNSW + tsvector RRF)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-border-hairline"
          >
            Cerrar
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {citations.length === 0 ? (
            <p className="text-sm text-text-secondary">
              No hay citas registradas para esta prescripción.
            </p>
          ) : (
            citations.map((citation) => (
              <article
                key={citation.chunk_id}
                className="rounded-2xl border border-border-hairline bg-surface-subtle p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums rounded-lg bg-surface-card px-2 py-0.5 font-mono text-[11px] font-semibold text-domain-running-ink">
                    {citation.chunk_id}
                  </span>
                  <span className="tabular-nums text-xs font-medium text-text-muted">
                    RRF {citation.rrf_score.toFixed(3)}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-text-primary">
                  {citation.source_title}
                </h3>
                {citation.section_title && (
                  <p className="text-xs text-text-muted">{citation.section_title}</p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                  {citation.excerpt}
                </p>
              </article>
            ))
          )}

          {references.length > 0 && (
            <div className="border-t border-border-hairline pt-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                Referencias bibliográficas
              </h3>
              <ul className="space-y-1.5 text-xs text-text-secondary">
                {references.map((ref) => (
                  <li key={ref.pmid}>
                    <span className="font-semibold text-text-primary">[PMID {ref.pmid}]</span>{" "}
                    {ref.citation}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
