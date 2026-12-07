import type { LlmProviderName } from "../api/client";
import { useModalDialog } from "../hooks/useModalDialog";

interface ByokModalProps {
  isOpen: boolean;
  provider: LlmProviderName;
  apiKey: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onChangeProvider: (provider: LlmProviderName) => void;
  onChangeApiKey: (key: string) => void;
  onClearKey: () => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function ByokModal({
  isOpen,
  provider,
  apiKey,
  isSubmitting,
  errorMessage,
  onChangeProvider,
  onChangeApiKey,
  onClearKey,
  onSubmit,
  onClose,
}: ByokModalProps) {
  const dialogRef = useModalDialog(isOpen, onClose);
  if (!isOpen) return null;

  // The local model needs no key.
  const needsKey = provider !== "local_openai_compatible";

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Configuración Live BYOK"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-[22px] border border-border-hairline bg-surface-card p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Modo Live (BYOK)</h2>
            <p className="mt-1 text-xs text-text-secondary">
              Ejecuta el grafo LangGraph de 4 nodos en tiempo real, con el modelo local o tu API
              key.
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

        <div className="mt-4 rounded-2xl border border-border-hairline bg-surface-subtle p-3.5 text-xs text-text-secondary">
          <span className="font-semibold text-text-primary">Seguridad BYOK (RNF-03):</span> Tu clave
          se guarda exclusivamente en memoria RAM de esta pestaña. Nunca se persiste en{" "}
          <code>localStorage</code>, <code>sessionStorage</code>, cookies ni base de datos.
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="byok-provider"
              className="mb-1.5 block text-xs font-semibold text-text-primary"
            >
              Proveedor LLM (X-LLM-Provider)
            </label>
            <select
              id="byok-provider"
              value={provider}
              onChange={(e) => onChangeProvider(e.target.value as LlmProviderName)}
              className="w-full rounded-xl border border-border-hairline bg-surface-subtle px-3 py-2 text-sm text-text-primary focus:border-domain-running-ink focus:outline-none"
            >
              <option value="local_openai_compatible">Modelo local (Ollama, sin clave)</option>
              <option value="gemini">Google Gemini (gemini)</option>
              <option value="openai">OpenAI (openai)</option>
            </select>
          </div>

          {needsKey && (
            <div>
              <label
                htmlFor="byok-api-key"
                className="mb-1.5 block text-xs font-semibold text-text-primary"
              >
                API Key efímera (X-LLM-API-Key)
              </label>
              <input
                id="byok-api-key"
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(e) => onChangeApiKey(e.target.value)}
                placeholder="Introduce tu API key..."
                className="w-full rounded-xl border border-border-hairline bg-surface-subtle px-3 py-2 text-sm text-text-primary focus:border-domain-running-ink focus:outline-none"
              />
            </div>
          )}

          {errorMessage && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-macro-protein">
              {errorMessage}
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-4">
          <button
            type="button"
            onClick={onClearKey}
            className="rounded-xl border border-border-hairline bg-surface-subtle px-3.5 py-2 text-xs font-semibold text-text-primary hover:bg-border-hairline"
          >
            Borrar clave de memoria
          </button>

          <button
            type="button"
            disabled={isSubmitting || (needsKey && apiKey.trim().length === 0)}
            onClick={onSubmit}
            className="rounded-xl bg-domain-running-ink px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isSubmitting ? "Ejecutando LangGraph..." : "Regenerar prescripción en vivo"}
          </button>
        </div>
      </div>
    </div>
  );
}
