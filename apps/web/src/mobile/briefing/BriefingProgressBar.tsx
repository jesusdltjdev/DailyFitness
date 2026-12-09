interface BriefingProgressBarProps {
  currentIndex: number;
  totalSlides: number;
  slideTitle: string;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}

const NAV_BUTTON_CLASS =
  "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[13px] font-semibold text-domain-running-ink transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:text-text-muted disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink";

export function BriefingProgressBar({
  currentIndex,
  totalSlides,
  slideTitle,
  onBack,
  onNext,
  onClose,
}: BriefingProgressBarProps) {
  const segments = Array.from({ length: totalSlides }, (_, index) => index);
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === totalSlides - 1;

  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center gap-2.5">
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={totalSlides}
          aria-valuenow={currentIndex + 1}
          aria-label={`Briefing ${currentIndex + 1} de ${totalSlides}: ${slideTitle}`}
          className="flex flex-1 gap-1.5"
        >
          {segments.map((index) => (
            <div
              key={index}
              data-testid="briefing-segment"
              className={`h-[4px] flex-1 rounded-full transition-colors ${
                index <= currentIndex ? "bg-text-primary" : "bg-[#D1D1D6]"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label="Cerrar briefing"
          onClick={onClose}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-card text-text-primary shadow-[0_2px_8px_rgba(28,28,30,0.08)] transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M2 2L10 10M10 2L2 10" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
      </div>

      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} disabled={isFirst} className={NAV_BUTTON_CLASS}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M10 3.2L5.2 8L10 12.8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Anterior</span>
        </button>
        <span className="text-[11px] font-semibold text-text-muted">
          {currentIndex + 1} / {totalSlides}
        </span>
        <button type="button" onClick={onNext} disabled={isLast} className={NAV_BUTTON_CLASS}>
          <span>Siguiente</span>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M6 3.2L10.8 8L6 12.8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
