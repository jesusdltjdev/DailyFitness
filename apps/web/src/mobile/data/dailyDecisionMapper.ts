import type {
  Alternative as ApiAlternative,
  DailyDecision as ApiDailyDecision,
  Effort as ApiEffort,
  DailyDecisionRequest,
} from "../../api/client";
import type {
  AlternativeActivityId,
  AlternativeEffortLevel,
  DailyDecisionAlternativeLog,
  DailyDecisionOutcome,
} from "../types";
import type { DecideDailyInput } from "./PhoneDataSource";

export const ALTERNATIVE_TO_API: Record<AlternativeActivityId, ApiAlternative> = {
  total_rest: "rest",
  mobility_20: "mobility",
  easy_walk_20: "walk",
  easy_run_z2_30: "easy_run_z2",
  gym_light_35: "full_gym",
};

export const ALTERNATIVE_LABELS: Record<ApiAlternative, string> = {
  rest: "Descanso completo",
  mobility: "Movilidad y estiramientos suaves",
  walk: "Caminata aeróbica suave",
  easy_run_z2: "Rodaje suave Z2",
  full_gym: "Fuerza completa de gimnasio",
};

export const EFFORT_TO_API: Record<AlternativeEffortLevel, ApiEffort> = {
  suave: "light",
  medio: "moderate",
  exigente: "demanding",
  maximo: "maximal",
};

export const EFFORT_LABELS: Record<ApiEffort, string> = {
  light: "Suave",
  moderate: "Medio",
  demanding: "Exigente",
  maximal: "Máximo",
};

export function mapDecideDailyInputToRequest(input: DecideDailyInput): DailyDecisionRequest {
  const base: DailyDecisionRequest = {
    saved_kind: input.savedKind,
    safety_flags: [...input.safetyFlags],
    decision: input.decision,
  };

  if (input.decision === "decline" && input.alternative) {
    return {
      ...base,
      alternative: ALTERNATIVE_TO_API[input.alternative.activityId],
      duration_min: input.alternative.durationMin,
      effort: EFFORT_TO_API[input.alternative.effort],
    };
  }

  return base;
}

export function mapApiDailyDecisionToOutcome(response: ApiDailyDecision): DailyDecisionOutcome {
  const log: DailyDecisionAlternativeLog | null = response.log
    ? {
        alternative: response.log.alternative,
        durationMin: response.log.duration_min,
        effort: response.log.effort,
        againstRecommendation: response.log.against_recommendation,
      }
    : null;

  return {
    savedKind: response.saved_kind,
    proposedKind: response.proposed_kind,
    adjustedBySafety: response.adjusted_by_safety,
    againstRecommendation: response.against_recommendation,
    log,
    storedPlanChanged: response.stored_plan_changed,
  };
}

export function formatAlternativeLogSummary(log: DailyDecisionAlternativeLog): string {
  const label = ALTERNATIVE_LABELS[log.alternative];
  const effortLabel = EFFORT_LABELS[log.effort];
  const detail = `${label} (${log.durationMin} min · Esfuerzo ${effortLabel})`;
  return log.againstRecommendation
    ? `Actividad registrada contra la recomendación: ${detail}.`
    : `Actividad alternativa registrada: ${detail}.`;
}
