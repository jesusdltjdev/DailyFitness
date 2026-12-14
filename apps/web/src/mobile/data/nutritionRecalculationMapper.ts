import type {
  NutritionPlanResult as ApiNutritionPlanResult,
  NutritionRecalculation as ApiNutritionRecalculation,
  PlanVariant as ApiPlanVariant,
  RecalculateRequest as ApiRecalculateRequest,
} from "../../api/client";
import type { NutritionSnapshot, ScenarioId } from "../types";

export const REACTIVE_REST_TITLE = "Día de descanso total";

/**
 * Canonical mapping from mobile showcase scenarios to seeded demo users (ADR-011 / D4).
 * All demo profiles remain strictly read-only and stateless on the API.
 */
export const SCENARIO_DEMO_USER_ID: Record<ScenarioId, string> = {
  hybrid_optimal: "demo-optimo",
  fatigue_veto: "demo-fatiga",
  moderate_change: "demo-doble",
  missed_session: "demo-inicio",
  onboarding: "demo-inicio",
};

export interface RecalculatedNutritionResult {
  asOf: string;
  planVariant: ApiPlanVariant;
  isRestMode: boolean;
  nutrition: NutritionSnapshot;
  raw: ApiNutritionPlanResult;
}

export function buildRecalculateNutritionRequest(
  scenarioId: ScenarioId,
  planVariant: ApiPlanVariant,
): ApiRecalculateRequest {
  return {
    user_id: SCENARIO_DEMO_USER_ID[scenarioId],
    plan_variant: planVariant,
  };
}

export function formatChoRangeEs(range: readonly [number, number]): string {
  const low = Math.round(range[0]);
  const high = Math.round(range[1]);
  return low === high ? `${low}` : `${low}–${high}`;
}

export function mapApiNutritionRecalculationToView(
  data: ApiNutritionRecalculation,
  currentNutrition: NutritionSnapshot,
): RecalculatedNutritionResult {
  const api = data.nutrition;
  const isRestMode = data.plan_variant === "total_rest";
  const kcalTarget = Math.round(api.kcal_today);
  const kcalRest = isRestMode ? kcalTarget : Math.round(api.kcal_base_goal);
  const trainingExtraKcal = isRestMode
    ? 0
    : Math.max(0, Math.round(api.kcal_today - api.kcal_base_goal - api.weekly_bank_adj_kcal));

  const preRange: [number, number] = [
    Math.round(api.pre_workout_cho_g_range[0]),
    Math.round(api.pre_workout_cho_g_range[1]),
  ];
  const intraRange: [number, number] = [
    Math.round(api.planned_intra_cho_g_per_h_range[0]),
    Math.round(api.planned_intra_cho_g_per_h_range[1]),
  ];
  const postChoRange: [number, number] = [
    Math.round(api.post_workout_cho_g_range[0]),
    Math.round(api.post_workout_cho_g_range[1]),
  ];
  const postProG = Math.round(api.post_workout_pro_g);

  const preWorkoutNote = isRestMode
    ? "Día de descanso: sin combustible de entreno."
    : preRange[1] > 0
      ? `${formatChoRangeEs(preRange)} g CH antes de la sesión.`
      : currentNutrition.preWorkoutNote;

  const postWorkoutNote = isRestMode
    ? "Día de descanso: sin combustible post-entreno."
    : postProG > 0
      ? postChoRange[1] > 0
        ? `${postProG} g P + ${formatChoRangeEs(postChoRange)} g CH tras la sesión.`
        : `${postProG} g P tras la sesión.`
      : currentNutrition.postWorkoutNote;

  const nutrition: NutritionSnapshot = {
    kcalTarget,
    kcalRest,
    proteinG: Math.round(api.protein_g),
    carbsG: Math.round(api.carbs_g),
    fatG: Math.round(api.fat_g),
    hydrationL: currentNutrition.hydrationL,
    preWorkoutNote,
    postWorkoutNote,
    trainingExtraKcal,
    weeklyBankAdjKcal: Math.round(api.weekly_bank_adj_kcal),
    preWorkoutChoRangeG: preRange,
    intraWorkoutChoRangeGPerH: intraRange,
    postWorkoutChoRangeG: postChoRange,
    postWorkoutProG: postProG,
    redsFloorTriggered: api.reds_floor_triggered,
  };

  return {
    asOf: data.as_of,
    planVariant: data.plan_variant,
    isRestMode,
    nutrition,
    raw: api,
  };
}
