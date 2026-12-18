interface OnboardingStepperProps {
  currentStep: number;
  totalSteps?: number;
  stepTitle: string;
  canGoBack: boolean;
  onBack: () => void;
}

const TOTAL_SEGMENTS = 8;

export function OnboardingStepper({
  currentStep,
  totalSteps = TOTAL_SEGMENTS,
  stepTitle,
  canGoBack,
  onBack,
}: OnboardingStepperProps) {
  const segments = Array.from({ length: totalSteps }, (_, index) => index + 1);

  return (
    <div className="space-y-2.5 pt-1">
      <div
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-valuenow={currentStep}
        aria-label={`Paso ${currentStep} de ${totalSteps}: ${stepTitle}`}
        className="flex gap-1.5"
      >
        {segments.map((stepIndex) => {
          const isFilled = stepIndex <= currentStep;
          return (
            <div
              key={stepIndex}
              data-stepper-segment=""
              className={`h-[4px] flex-1 rounded-full transition-colors ${
                isFilled ? "bg-text-primary" : "bg-[#D1D1D6]"
              }`}
            />
          );
        })}
      </div>

      <div className="flex min-h-[26px] items-center justify-between">
        {canGoBack ? (
          <button
            type="button"
            onClick={onBack}
            className="hit-area relative inline-flex items-center gap-1 rounded-full py-0.5 pr-2 text-[14px] font-medium text-domain-running-ink transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M10 3.2L5.2 8L10 12.8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Atrás</span>
          </button>
        ) : (
          <span className="text-[11.5px] font-semibold text-domain-running-ink">
            Configuración inicial
          </span>
        )}

        <span className="tabular-nums text-[11px] font-medium text-text-muted">
          Paso {currentStep} de {totalSteps}
        </span>
      </div>
    </div>
  );
}
