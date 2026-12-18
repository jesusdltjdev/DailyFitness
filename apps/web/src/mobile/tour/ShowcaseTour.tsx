import { useEffect, useRef } from "react";
import { useModalA11y } from "../useModalA11y";
import { TOUR_STEPS } from "./tourSteps";
import type { ShowcaseTour } from "./useShowcaseTour";

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink";
const POPOVER_ID = "showcase-tour-popover";

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Laptop header entry + non-modal popover. The entry never changes size, so dismissing shifts nothing. */
export function TourLaptopEntry({ tour }: { tour: ShowcaseTour }) {
  const { isOpen, isDismissed, stepIndex, open, dismiss, goToStep } = tour;
  const entryRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  useEffect(() => {
    if (!isOpen) return;
    const popover = popoverRef.current;
    popover?.querySelector<HTMLElement>("[data-tour-primary]")?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      // Escape from the phone's own sheets must not also close the tour.
      if (event.key !== "Escape" || !popover?.contains(event.target as Node)) return;
      event.preventDefault();
      dismiss();
      entryRef.current?.focus();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, dismiss]);

  const toggle = () => {
    if (isOpen) {
      dismiss();
      return;
    }
    open();
    goToStep(0);
  };

  return (
    <div className="relative">
      <button
        ref={entryRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={POPOVER_ID}
        data-testid="tour-entry"
        onClick={toggle}
        className={`hit-area relative rounded-full border px-3.5 py-1 text-[12px] font-semibold transition-colors ${FOCUS_RING} ${
          isDismissed
            ? "border-border-hairline bg-surface-card text-text-primary hover:bg-surface-subtle"
            : "border-domain-running-ink bg-domain-running-ink text-surface-card hover:opacity-90"
        }`}
      >
        Recorrido de 60 s
      </button>

      {isOpen && step && (
        <div
          ref={popoverRef}
          id={POPOVER_ID}
          role="dialog"
          aria-label="Recorrido de 60 s"
          data-testid="tour-popover"
          className="absolute right-0 top-full z-40 mt-2 w-[320px] rounded-[20px] border border-border-hairline bg-surface-card p-4 shadow-[0_12px_32px_rgba(28,28,30,0.16)]"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-domain-running-ink">
              Paso {stepIndex + 1} de {TOUR_STEPS.length}
            </p>
            <button
              type="button"
              aria-label="Cerrar recorrido"
              onClick={() => {
                dismiss();
                entryRef.current?.focus();
              }}
              className={`hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-text-primary hover:bg-border-hairline ${FOCUS_RING}`}
            >
              <CloseIcon />
            </button>
          </div>
          <h2 className="mt-1.5 text-[15px] font-bold leading-snug text-text-primary">
            {step.title}
          </h2>
          <p className="mt-1 text-[12.5px] leading-snug text-text-secondary">{step.detail}</p>
          <div className="mt-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => goToStep(stepIndex - 1)}
              className={`min-h-[44px] rounded-full border border-border-hairline px-4 text-[12.5px] font-semibold text-text-primary hover:bg-surface-subtle disabled:opacity-40 ${FOCUS_RING}`}
            >
              Anterior
            </button>
            <button
              type="button"
              data-tour-primary
              onClick={() => (isLast ? dismiss() : goToStep(stepIndex + 1))}
              className={`min-h-[44px] rounded-full bg-domain-running-ink px-5 text-[12.5px] font-semibold text-surface-card hover:opacity-90 ${FOCUS_RING}`}
            >
              {isLast ? "Terminar" : "Siguiente"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Phone-mode entry: a small pill in the top bar. The button itself is the 44 px touch target
 * (no `::after` hit-area overlay) and the inner span draws the pill, so taps always land on it.
 */
export function TourMobileEntry({ tour }: { tour: ShowcaseTour }) {
  return (
    <button
      type="button"
      data-testid="tour-entry"
      aria-haspopup="dialog"
      aria-expanded={tour.isOpen}
      onClick={tour.open}
      className={`group flex min-h-[44px] items-center rounded-full ${FOCUS_RING}`}
    >
      <span className="rounded-full border border-domain-running-ink px-3 py-1.5 text-[11.5px] font-semibold text-domain-running-ink transition-colors group-hover:bg-domain-running/8">
        ¿Qué mirar?
      </span>
    </button>
  );
}

/** Phone-mode sheet listing the same steps; picking one applies it and closes the sheet. */
export function TourMobileSheet({ tour }: { tour: ShowcaseTour }) {
  const { isOpen, close, goToStep } = tour;
  const dialogRef = useModalA11y<HTMLDivElement>(close, isOpen);

  if (!isOpen) return null;

  return (
    <div
      data-testid="tour-sheet-backdrop"
      className="absolute inset-0 z-50 flex flex-col justify-end bg-text-primary/40"
      role="presentation"
    >
      <button
        type="button"
        aria-label="Cerrar recorrido"
        tabIndex={-1}
        onClick={close}
        className="min-h-0 flex-1 bg-transparent"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="¿Qué mirar?"
        data-testid="tour-sheet"
        className="phone-safe-bottom max-h-[85%] overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-border-hairline bg-surface-card px-4 pt-4 pb-3 shadow-[0_-8px_32px_rgba(28,28,30,0.22)]"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-text-primary">¿Qué mirar? · 60 s</h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={close}
            className={`hit-area relative flex h-9 w-9 items-center justify-center rounded-full bg-surface-subtle text-text-primary ${FOCUS_RING}`}
          >
            <CloseIcon />
          </button>
        </div>
        <ol className="mt-3 space-y-2">
          {TOUR_STEPS.map((step, index) => (
            <li key={step.id} className="rounded-[16px] bg-surface-subtle/80 p-3">
              <p className="text-[13px] font-bold text-text-primary">
                {index + 1}. {step.title}
              </p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">{step.detail}</p>
              <button
                type="button"
                onClick={() => {
                  goToStep(index);
                  close();
                }}
                className={`mt-2 min-h-[44px] rounded-full bg-domain-running-ink px-4 text-[12.5px] font-semibold text-surface-card hover:opacity-90 ${FOCUS_RING}`}
              >
                Ver este paso
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
