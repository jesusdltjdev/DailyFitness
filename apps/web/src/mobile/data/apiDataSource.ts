import { previewPlan } from "../../api/client";
import { formatLocalIsoDate } from "../onboarding/dateUtils";
import type { OnboardingPayload, PlanPreview } from "../types";
import { mockDataSource } from "./mockDataSource";
import type { PhoneDataSource } from "./PhoneDataSource";
import { mapApiPlanPreviewToView, mapOnboardingPayloadToRequest } from "./planPreviewMapper";

export const PLAN_PREVIEW_NETWORK_ERROR_MESSAGE =
  "No pudimos conectar con el servicio de planes. Comprueba que la API esté disponible e inténtalo de nuevo.";

export const PLAN_PREVIEW_VALIDATION_ERROR_MESSAGE =
  "Algunas respuestas no son válidas para calcular el plan inicial. Revisa tus opciones e inténtalo de nuevo.";

export class PlanPreviewApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "PlanPreviewApiError";
    this.status = status;
  }
}

export interface ApiDataSourceOptions {
  /** Override local "today" ISO date (YYYY-MM-DD) for deterministic tests. */
  getTodayIso?: () => string;
}

export function createApiDataSource(options: ApiDataSourceOptions = {}): PhoneDataSource {
  const getTodayIso = options.getTodayIso ?? (() => formatLocalIsoDate(new Date()));

  return {
    getScenarioProfile(scenarioId) {
      return mockDataSource.getScenarioProfile(scenarioId);
    },

    async previewColdStartPlan(payload: OnboardingPayload): Promise<PlanPreview> {
      const body = mapOnboardingPayloadToRequest(payload, getTodayIso());

      let result: Awaited<ReturnType<typeof previewPlan>>;
      try {
        result = await previewPlan({ body });
      } catch {
        throw new PlanPreviewApiError(PLAN_PREVIEW_NETWORK_ERROR_MESSAGE, null);
      }

      if (result.error || !result.data) {
        const status = result.response?.status ?? null;
        const message =
          status === 422
            ? PLAN_PREVIEW_VALIDATION_ERROR_MESSAGE
            : PLAN_PREVIEW_NETWORK_ERROR_MESSAGE;
        throw new PlanPreviewApiError(message, status);
      }

      return mapApiPlanPreviewToView(result.data, payload);
    },

    getTodayBriefing(scenarioId) {
      return mockDataSource.getTodayBriefing(scenarioId);
    },

    getMissedSessionAdjustment(input) {
      return mockDataSource.getMissedSessionAdjustment(input);
    },
  };
}

export const apiDataSource: PhoneDataSource = createApiDataSource();
