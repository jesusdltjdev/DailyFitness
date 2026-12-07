import { useState } from "react";

const STORAGE_KEY = "df-demo-notice-seen";

// Storage can be unavailable (private mode): the notice then shows again, which is harmless.
function wasSeen(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** First-visit notice of the demo: Art. 50 EU AI Act and non-medical boundary. */
export function DemoNotice() {
  const [isVisible, setIsVisible] = useState(() => !wasSeen());
  if (!isVisible) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Dismissed for this visit only.
    }
    setIsVisible(false);
  };

  return (
    <aside
      aria-label="Aviso sobre la demo"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-border-hairline bg-surface-card p-5 shadow-xs"
    >
      <div className="max-w-3xl text-sm text-text-secondary">
        <p className="font-semibold text-text-primary">
          Estás viendo una demo con datos sintéticos
        </p>
        <p className="mt-1">
          Las sesiones y explicaciones del Coach las genera una inteligencia artificial. Es
          orientación deportiva: no diagnostica, no trata y no sustituye a un profesional sanitario.
        </p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="rounded-xl bg-domain-running-ink px-4 py-2 text-xs font-semibold text-white"
      >
        Entendido
      </button>
    </aside>
  );
}
