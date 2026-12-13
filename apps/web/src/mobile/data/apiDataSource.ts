import {
  advancePlan,
  decideDaily as decideDailyApi,
  previewPlan,
  replaceMissedRun,
} from "../../api/client";
import { formatLocalIsoDate } from "../onboarding/dateUtils";
import type {
  DailyDecisionOutcome,
  MissedSessionAdjustment,
  OnboardingPayload,
  PlanPreview,
  WeeklyAdvanceResult,
} from "../types";
import { mapApiDailyDecisionToOutcome, mapDecideDailyInputToRequest } from "./dailyDecisionMapper";
import { mapApiReplaceMissedToAdjustment } from "./missedSessionMapper";
import { mockDataSource } from "./mockDataSource";
import type {
  DecideDailyInput,
  PhoneDataSource,
  ReplaceMissedSessionInput,
  WeeklyAdvanceInput,
} from "./PhoneDataSource";
import { buildPlanAdvanceRequest, mapApiPlanAdvanceToView } from "./planAdvanceMapper";
import { mapApiPlanPreviewToView, mapOnboardingPayloadToRequest } from "./planPreviewMapper";

export const PLAN_PREVIEW_NETWORK_ERROR_MESSAGE =
  "No pudimos conectar con el servicio de planes. Comprueba que la API esté disponible e inténtalo de nuevo.";

export const PLAN_PREVIEW_VALIDATION_ERROR_MESSAGE =
  "Algunas respuestas no son válidas para calcular el plan inicial. Revisa tus opciones e inténtalo de nuevo.";

export const PLAN_ADVANCE_NETWORK_ERROR_MESSAGE =
  "No pudimos conectar con el servicio de planes para avanzar la semana. Comprueba que la API esté disponible e inténtalo de nuevo.";

export const PLAN_ADVANCE_VALIDATION_ERROR_MESSAGE =
  "Los datos del plan actual no son válidos para avanzar la semana. Revisa la configuración e inténtalo de nuevo.";

export const MISSED_SESSION_NETWORK_ERROR_MESSAGE =
  "No pudimos calcular el reajuste de la sesión perdida. Comprueba que la API esté disponible e inténtalo de nuevo.";

export const MISSED_SESSION_VALIDATION_ERROR_MESSAGE =
  "Los datos de la semana no permiten calcular el reajuste automático. Revisa la configuración e inténtalo de nuevo.";

export const DAILY_DECISION_NETWORK_ERROR_MESSAGE =
  "No pudimos registrar tu decisión de hoy. Comprueba que la API esté disponible e inténtalo de nuevo.";

export const DAILY_DECISION_VALIDATION_ERROR_MESSAGE =
  "La opción elegida no es válida para el registro diario. Revisa tu selección e inténtalo de nuevo.";

export class PlanPreviewApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "PlanPreviewApiError";
    this.status = status;
  }
}

export class PlanAdvanceApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "PlanAdvanceApiError";
    this.status = status;
  }
}

export class MissedSessionApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "MissedSessionApiError";
    this.status = status;
  }
}

export class DailyDecisionApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "DailyDecisionApiError";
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

    async replaceMissedSession(input: ReplaceMissedSessionInput): Promise<MissedSessionAdjustment> {
      let result: Awaited<ReturnType<typeof replaceMissedRun>>;
      try {
        result = await replaceMissedRun({ body: input.request });
      } catch {
        throw new MissedSessionApiError(MISSED_SESSION_NETWORK_ERROR_MESSAGE, null);
      }

      if (result.error || !result.data) {
        const status = result.response?.status ?? null;
        const message =
          status === 422
            ? MISSED_SESSION_VALIDATION_ERROR_MESSAGE
            : MISSED_SESSION_NETWORK_ERROR_MESSAGE;
        throw new MissedSessionApiError(message, status);
      }

      return mapApiReplaceMissedToAdjustment(result.data, input);
    },

    async decideDaily(input: DecideDailyInput): Promise<DailyDecisionOutcome> {
      const body = mapDecideDailyInputToRequest(input);

      let result: Awaited<ReturnType<typeof decideDailyApi>>;
      try {
        result = await decideDailyApi({ body });
      } catch {
        throw new DailyDecisionApiError(DAILY_DECISION_NETWORK_ERROR_MESSAGE, null);
      }

      if (result.error || !result.data) {
        const status = result.response?.status ?? null;
        const message =
          status === 422
            ? DAILY_DECISION_VALIDATION_ERROR_MESSAGE
            : DAILY_DECISION_NETWORK_ERROR_MESSAGE;
        throw new DailyDecisionApiError(message, status);
      }

      return mapApiDailyDecisionToOutcome(result.data);
    },

    async advanceWeeklyPlan(input: WeeklyAdvanceInput): Promise<WeeklyAdvanceResult> {
      const body = buildPlanAdvanceRequest(input.profile, input.requestOverride);

      let result: Awaited<ReturnType<typeof advancePlan>>;
      try {
        result = await advancePlan({ body });
      } catch {
        throw new PlanAdvanceApiError(PLAN_ADVANCE_NETWORK_ERROR_MESSAGE, null);
      }

      if (result.error || !result.data) {
        const status = result.response?.status ?? null;
        const message =
          status === 422
            ? PLAN_ADVANCE_VALIDATION_ERROR_MESSAGE
            : PLAN_ADVANCE_NETWORK_ERROR_MESSAGE;
        throw new PlanAdvanceApiError(message, status);
      }

      return mapApiPlanAdvanceToView(result.data, input.profile, body);
    },
  };
}

export const apiDataSource: PhoneDataSource = createApiDataSource();
