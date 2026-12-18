import type { BriefingSlideId } from "../briefing/briefingModel";
import type { MobileOverlay, MobileTab, ScenarioId } from "../types";

export interface TourStep {
  id: string;
  title: string;
  detail: string;
  scenarioId: ScenarioId;
  tab: MobileTab;
  overlay: MobileOverlay;
  /** Briefing slide to open on, so the step lands on the point it describes. */
  startSlide?: BriefingSlideId;
  /** Draws a static ring around «Ver evidencia utilizada» while this step is active. */
  highlightsEvidence: boolean;
}

/** The 60-second path: every step only switches existing mock state, no backend involved. */
export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "coach-evidence",
    title: "Coach con fuentes citadas",
    detail:
      "La recomendación de hoy cita sus fuentes. Pulsa «Ver evidencia utilizada» para ver de dónde sale cada afirmación.",
    scenarioId: "hybrid_optimal",
    tab: "resumen",
    overlay: "briefing",
    startSlide: "db04b",
    highlightsEvidence: true,
  },
  {
    id: "safety-veto",
    title: "Una regla de seguridad en acción",
    detail:
      "Con la fatiga alta, el Coach baja la sesión a rodaje suave en vez de forzar las series. Comprueba el motivo en el briefing.",
    scenarioId: "fatigue_veto",
    tab: "resumen",
    overlay: "briefing",
    startSlide: "db05",
    highlightsEvidence: false,
  },
  {
    id: "missed-session",
    title: "Una sesión perdida no se acumula",
    detail:
      "Elena faltó el jueves: calcula el reajuste en el briefing y verás que no duplica el volumen de la semana.",
    scenarioId: "missed_session",
    tab: "resumen",
    overlay: "briefing",
    startSlide: "db05",
    highlightsEvidence: false,
  },
  {
    id: "plan-progress",
    title: "El plan y su progreso",
    detail:
      "Vuelve al perfil principal y abre Entreno: plan de 4 semanas, progresión y sesiones de cada semana.",
    scenarioId: "hybrid_optimal",
    tab: "entreno",
    overlay: null,
    highlightsEvidence: false,
  },
];
