interface BriefingProgressBarProps {
  currentIndex: number;
  totalSlides: number;
  slideTitle: string;
  slideKey: string;
  isAutoAdvancing: boolean;
  isPaused: boolean;
  durationMs: number;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function BriefingProgressBar({
  currentIndex,
  totalSlides,
  slideTitle,
  slideKey,
  isAutoAdvancing,
  isPaused,
  durationMs,
  onBack,
  onNext,
  onClose,
}: BriefingProgressBarProps) {
  const segments = Array.from({ length: totalSlides }, (_, index) => index);
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === totalSlides - 1;

  return (
<<<<<<< HEAD
    <div className="relative z-10 flex shrink-0 items-center gap-3 px-4 pt-[46px] pb-1.5">
=======
    <div className="relative z-10 flex shrink-0 items-center gap-3 px-4 pt-[var(--phone-top-inset,52px)] pb-2">
>>>>>>> origin/main
      {/* Penpot DailyStepper: thin 3px crisp segments with Stories animated active bar */}
      <div className="relative flex flex-1 items-center py-1.5">
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={totalSlides}
          aria-valuenow={currentIndex + 1}
          aria-label={`Briefing ${currentIndex + 1} de ${totalSlides}: ${slideTitle}`}
          className="flex w-full gap-[4px]"
        >
          {segments.map((index) => {
            const isPast = index < currentIndex;
            const isActive = index === currentIndex;

            return (
              <div
                key={index}
                data-testid="briefing-segment"
                className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-border-hairline"
              >
                {isPast && <div className="h-full w-full rounded-full bg-text-primary" />}
                {isActive && isAutoAdvancing && (
                  <div
                    key={slideKey}
                    data-testid="briefing-active-fill"
                    data-animated="true"
                    className="briefing-story-fill h-full w-full origin-left rounded-full bg-text-primary"
                    style={{
                      animationDuration: `${durationMs}ms`,
                      animationPlayState: isPaused ? "paused" : "running",
                    }}
                  />
                )}
                {isActive && !isAutoAdvancing && (
                  <div
                    data-testid="briefing-active-fill"
                    data-animated="false"
                    className="h-full w-full rounded-full bg-text-primary"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Accessible story tap zones matching Penpot Hotspot_F2_Back & forward tap */}
        <button
          type="button"
          aria-label="Anterior"
          onClick={onBack}
          disabled={isFirst}
          className="absolute inset-y-0 left-0 w-1/2 rounded-l-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink disabled:cursor-default"
        />
        <button
          type="button"
          aria-label="Siguiente"
          onClick={onNext}
          disabled={isLast}
          className="absolute inset-y-0 right-0 w-1/2 rounded-r-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink disabled:cursor-default"
        />
      </div>

      <button
        type="button"
        aria-label="Cerrar briefing"
        onClick={onClose}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-hairline bg-surface-card/90 text-text-secondary shadow-[0_2px_8px_rgba(28,28,30,0.08)] transition-colors hover:bg-surface-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
      >
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path
            d="M2.2 2.2L9.8 9.8M9.8 2.2L2.2 9.8"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}
