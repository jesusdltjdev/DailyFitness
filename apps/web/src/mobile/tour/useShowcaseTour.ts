import { useCallback, useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { TOUR_STEPS } from "./tourSteps";

const DISMISSED_KEY = "dailyfitness.tour.dismissed";

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function persistDismissed(): void {
  try {
    window.sessionStorage.setItem(DISMISSED_KEY, "1");
  } catch {
    // Storage blocked (private mode): the tour simply stays suggested for this page load.
  }
}

export interface ShowcaseTour {
  isOpen: boolean;
  /** True once the visitor closed the tour in this browser session (sessionStorage only). */
  isDismissed: boolean;
  stepIndex: number;
  /** True while «Ver evidencia utilizada» should wear the highlight ring. */
  highlightsEvidence: boolean;
  open: () => void;
  /** Hides the tour without marking it as dismissed (used when the layout changes). */
  close: () => void;
  dismiss: () => void;
  goToStep: (index: number) => void;
}

export function useShowcaseTour(): ShowcaseTour {
  const { state, switchScenario, setActiveTab, setOverlay } = useMockStore();
  const activeScenarioId = state.activeScenarioId;
  const [isOpen, setIsOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState(readDismissed);
  const [stepIndex, setStepIndex] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);

  const goToStep = useCallback(
    (index: number) => {
      const step = TOUR_STEPS[index];
      if (!step) return;
      // Re-selecting the current profile would wipe the session changes the visitor made.
      if (step.scenarioId !== activeScenarioId) switchScenario(step.scenarioId);
      setActiveTab(step.tab);
      if (step.overlay) setOverlay(step.overlay, { startSlide: step.startSlide });
      setStepIndex(index);
      setHasStarted(true);
    },
    [activeScenarioId, switchScenario, setActiveTab, setOverlay],
  );

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const dismiss = useCallback(() => {
    persistDismissed();
    setIsDismissed(true);
    setIsOpen(false);
    setHasStarted(false);
  }, []);

  const currentStep = TOUR_STEPS[stepIndex];
  // The ring outlives the mobile sheet (it closes on pick) but not a manual change of profile.
  const highlightsEvidence =
    hasStarted &&
    currentStep?.highlightsEvidence === true &&
    currentStep.scenarioId === activeScenarioId;

  return {
    isOpen,
    isDismissed,
    stepIndex,
    highlightsEvidence,
    open,
    close,
    dismiss,
    goToStep,
  };
}
