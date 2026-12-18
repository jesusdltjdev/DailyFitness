import {
  advancePlan,
  decideDaily as decideDailyApi,
  getDashboard as getDashboardApi,
  type PlanAdvanceRequest,
  prescribeDemo,
  previewPlan,
  recalculateNutrition as recalculateNutritionApi,
  replaceMissedRun,
} from "../../api/client";
import { formatLocalIsoDate } from "../onboarding/dateUtils";
import type {
  CoachPrescription,
  DailyDecisionOutcome,
  MissedSessionAdjustment,
  OnboardingPayload,
  PlanPreview,
  WeeklyAdvanceResult,
} from "../types";
import { mapApiDailyDecisionToOutcome, mapDecideDailyInputToRequest } from "./dailyDecisionMapper";
import {
  type DashboardViewModel,
  type DemoScenarioId,
  mapApiDashboardToView,
  SCENARIO_TO_DEMO_USER_ID,
} from "./dashboardMapper";
import { mapApiReplaceMissedToAdjustment } from "./missedSessionMapper";
import { mockDataSource } from "./mockDataSource";
import {
  buildRecalculateNutritionRequest,
  mapApiNutritionRecalculationToView,
  type RecalculatedNutritionResult,
} from "./nutritionRecalculationMapper";
import type {
  DecideDailyInput,
  GetPrescriptionInput,
  PhoneDataSource,
  RecalculateNutritionInput,
  ReplaceMissedSessionInput,
  WeeklyAdvanceInput,
} from "./PhoneDataSource";
import { buildPlanAdvanceRequest, mapApiPlanAdvanceToView } from "./planAdvanceMapper";
import { mapApiPlanPreviewToView, mapOnboardingPayloadToRequest } from "./planPreviewMapper";
import { mapApiPrescriptionToView } from "./prescriptionMapper";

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

export const PRESCRIPTION_NETWORK_ERROR_MESSAGE =
  "No pudimos cargar la recomendación ni la evidencia del Coach. Comprueba que la API esté disponible e inténtalo de nuevo.";

export const PRESCRIPTION_NOT_FOUND_ERROR_MESSAGE =
  "No hay una recomendación guardada disponible para este perfil demo.";

export const DASHBOARD_NETWORK_ERROR_MESSAGE =
  "No pudimos cargar los datos reales del perfil desde la API. Comprueba la conexión e inténtalo de nuevo.";

export const DASHBOARD_NOT_FOUND_ERROR_MESSAGE =
  "No encontramos datos de dashboard para este perfil demo en el servidor.";

export const NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE =
  "No pudimos recalcular el presupuesto de nutrición. Comprueba que la API esté disponible e inténtalo de nuevo.";

export const NUTRITION_RECALCULATE_VALIDATION_ERROR_MESSAGE =
  "No se pudo recalcular la nutrición para este perfil. Inténtalo de nuevo.";

export const RATE_LIMIT_ERROR_MESSAGE =
  "Has alcanzado el límite de peticiones del servicio. Espera un momento e inténtalo de nuevo.";

/** Honest 429 copy with the server's wait time (Retry-After in seconds) when it is sent. */
export function buildRateLimitMessage(response: Response | undefined): string {
  const seconds = Number(response?.headers.get("Retry-After"));
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return RATE_LIMIT_ERROR_MESSAGE;
  }
  const wait = Math.ceil(seconds);
  return `Has alcanzado el límite de peticiones del servicio. Vuelve a intentarlo en ${wait} ${wait === 1 ? "segundo" : "segundos"}.`;
}

/** 429 gets the rate-limit copy; every other status keeps the flow's own message. */
function messageForFailure(response: Response | undefined, fallback: string): string {
  return response?.status === 429 ? buildRateLimitMessage(response) : fallback;
}

/** Base of the errors this source throws on purpose; their message is already Spanish user copy. */
export class DataSourceError extends Error {}

/**
 * The message to show for a failed data-source call: the copy of a DataSourceError, or the
 * Spanish fallback for anything else (a mapper bug or an API value this build does not know),
 * so a JavaScript message never reaches the user.
 */
export function userFacingErrorMessage(error: unknown, fallback: string): string {
  return error instanceof DataSourceError && error.message.trim().length > 0
    ? error.message
    : fallback;
}

export class PlanPreviewApiError extends DataSourceError {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "PlanPreviewApiError";
    this.status = status;
  }
}

export class PlanAdvanceApiError extends DataSourceError {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "PlanAdvanceApiError";
    this.status = status;
  }
}

export class MissedSessionApiError extends DataSourceError {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "MissedSessionApiError";
    this.status = status;
  }
}

export class DailyDecisionApiError extends DataSourceError {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "DailyDecisionApiError";
    this.status = status;
  }
}

export class PrescriptionApiError extends DataSourceError {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "PrescriptionApiError";
    this.status = status;
  }
}

export class DashboardApiError extends DataSourceError {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "DashboardApiError";
    this.status = status;
  }
}

export class NutritionRecalculateApiError extends DataSourceError {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "NutritionRecalculateApiError";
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
    getTodayIso,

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
        throw new PlanPreviewApiError(messageForFailure(result.response, message), status);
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
        throw new MissedSessionApiError(messageForFailure(result.response, message), status);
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
        throw new DailyDecisionApiError(messageForFailure(result.response, message), status);
      }

      return mapApiDailyDecisionToOutcome(result.data);
    },

    async advanceWeeklyPlan(input: WeeklyAdvanceInput): Promise<WeeklyAdvanceResult> {
      const historyLoads = (input.weeklyHistory ?? []).map((week) => week.loadAu);
      const override: Partial<PlanAdvanceRequest> | undefined =
        historyLoads.length > 0
          ? { weekly_load_au: historyLoads, ...input.requestOverride }
          : input.requestOverride;
      const body = buildPlanAdvanceRequest(input.profile, override);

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
        throw new PlanAdvanceApiError(messageForFailure(result.response, message), status);
      }

      return mapApiPlanAdvanceToView(result.data, input.profile, body);
    },

    async getPrescription(input: GetPrescriptionInput): Promise<CoachPrescription> {
      // Live run when the server allows it; otherwise the server sends the snapshot.
      let result: Awaited<ReturnType<typeof prescribeDemo>>;
      try {
        result = await prescribeDemo({
          body: {
            user_id: input.userId,
            ...(input.planVariant ? { plan_variant: input.planVariant } : {}),
          },
        });
      } catch {
        throw new PrescriptionApiError(PRESCRIPTION_NETWORK_ERROR_MESSAGE, null);
      }

      if (
        result.error ||
        !result.data ||
        typeof result.data.session_title !== "string" ||
        !Array.isArray(result.data.citations)
      ) {
        const status = result.response?.status ?? null;
        const message =
          status === 404
            ? PRESCRIPTION_NOT_FOUND_ERROR_MESSAGE
            : PRESCRIPTION_NETWORK_ERROR_MESSAGE;
        throw new PrescriptionApiError(messageForFailure(result.response, message), status);
      }

      try {
        return mapApiPrescriptionToView(result.data, input.userId);
      } catch {
        throw new PrescriptionApiError(
          PRESCRIPTION_NETWORK_ERROR_MESSAGE,
          result.response?.status ?? null,
        );
      }
    },

    async getDashboard(scenarioId: DemoScenarioId): Promise<DashboardViewModel> {
      const userId = SCENARIO_TO_DEMO_USER_ID[scenarioId];

      let result: Awaited<ReturnType<typeof getDashboardApi>>;
      try {
        result = await getDashboardApi({ path: { user_id: userId } });
      } catch {
        throw new DashboardApiError(DASHBOARD_NETWORK_ERROR_MESSAGE, null);
      }

      if (result.error || !result.data) {
        const status = result.response?.status ?? null;
        const message =
          status === 404 ? DASHBOARD_NOT_FOUND_ERROR_MESSAGE : DASHBOARD_NETWORK_ERROR_MESSAGE;
        throw new DashboardApiError(messageForFailure(result.response, message), status);
      }

      return mapApiDashboardToView(result.data, scenarioId);
    },

    async recalculateNutrition(
      input: RecalculateNutritionInput,
    ): Promise<RecalculatedNutritionResult> {
      const body = buildRecalculateNutritionRequest(input.scenarioId, input.planVariant);

      let result: Awaited<ReturnType<typeof recalculateNutritionApi>>;
      try {
        result = await recalculateNutritionApi({ body });
      } catch {
        throw new NutritionRecalculateApiError(NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE, null);
      }

      if (result.error || !result.data) {
        const status = result.response?.status ?? null;
        const message =
          status === 422 || status === 404
            ? NUTRITION_RECALCULATE_VALIDATION_ERROR_MESSAGE
            : NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE;
        throw new NutritionRecalculateApiError(messageForFailure(result.response, message), status);
      }

      return mapApiNutritionRecalculationToView(result.data, input.currentNutrition);
    },
  };
}

export const apiDataSource: PhoneDataSource = createApiDataSource();
