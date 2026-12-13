import type { Citation } from "../api/client";
import { useModalDialog } from "../hooks/useModalDialog";
import {
  collectEvidenceGlossary,
  formatEvidenceExcerpt,
} from "../mobile/briefing/evidencePlainText";

interface EvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  citations: Citation[];
}

export function EvidenceDrawer({ isOpen, onClose, citations }: EvidenceDrawerProps) {
  const dialogRef = useModalDialog(isOpen, onClose);
  if (!isOpen) return null;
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
            <h2 className="text-lg font-semibold text-text-primary">Evidencia utilizada</h2>
            <p className="text-xs text-text-secondary">
              Estudios y criterios deportivos en los que se apoya la recomendación de hoy.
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

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          <EvidenceList citations={citations} />
          <p className="mt-4 border-t border-border-hairline pt-4 text-xs text-text-secondary">
            El ritmo ajustado por desnivel de Carreras es solo informativo: no se usa en el
            análisis.
          </p>
        </div>
      </div>
    </div>
  );
}

export function EvidenceList({ citations }: { citations: Citation[] }) {
  // Several chunks can cite the same paper: list each one once.
  const references = [
    ...new Map(citations.flatMap((c) => c.references).map((ref) => [ref.pmid, ref])).values(),
  ];
  const glossary = collectEvidenceGlossary(citations);

  return (
    <div className="space-y-3">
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
            <h3 className="text-sm font-semibold text-text-primary">{citation.source_title}</h3>
            {citation.section_title && (
              <p className="mt-0.5 text-xs text-text-muted">{citation.section_title}</p>
            )}
            <p className="mt-2 text-xs leading-relaxed text-text-secondary">
              {formatEvidenceExcerpt(citation.excerpt)}
            </p>
          </article>
        ))
      )}

      {glossary.length > 0 && (
        <div className="border-t border-border-hairline pt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
            Qué significa cada término
          </h3>
          <dl className="space-y-2 text-xs text-text-secondary">
            {glossary.map((entry) => (
              <div key={entry.key}>
                <dt className="font-semibold text-text-primary">{entry.label}</dt>
                <dd className="mt-0.5 leading-relaxed">{entry.explanation}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {references.length > 0 && (
        <div className="border-t border-border-hairline pt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
            Referencias bibliográficas
          </h3>
          <ul className="space-y-1.5 text-xs text-text-secondary">
            {references.map((ref) => (
              <li key={ref.pmid}>
                <span className="font-semibold text-text-primary">[PubMed {ref.pmid}]</span>{" "}
                {ref.citation}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
