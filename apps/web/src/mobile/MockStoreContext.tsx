import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type { PlanVariant as ApiPlanVariant, PlanAdvanceRequest } from "../api/client";
import type { BriefingSlideId } from "./briefing/briefingModel";
import {
  buildPlanBlockSummary,
  DAILY_DECISION_NETWORK_ERROR_MESSAGE,
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  enrichFourWeekOutline,
  formatAlternativeLogSummary,
  isDemoScenarioId,
  MISSED_SESSION_NETWORK_ERROR_MESSAGE,
  mockDataSource,
  NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE,
  type PhoneDataSource,
  PLAN_ADVANCE_NETWORK_ERROR_MESSAGE,
  PLAN_PREVIEW_NETWORK_ERROR_MESSAGE,
  PRESCRIPTION_NETWORK_ERROR_MESSAGE,
  resolveDemoUserId,
  syncProfileMetricsFromDashboard,
  userFacingErrorMessage,
} from "./data";
import { formatCompactWorkoutDateEs, formatLongDateEs } from "./data/chartDateAxis";
import { resolveDisplayTodayIso, resolveWeighInTime } from "./displayToday";
import { formatShortRaceDate } from "./onboarding/dateUtils";
import { DEFAULT_STARTER_ROUTINES, DEMO_INICIO_MISSED_SESSION_REQUEST } from "./scenarios";
import {
  ALTERNATIVE_ACTIVITY_OPTIONS,
  type AlternativeActivitySubmission,
  type BriefingDecision,
  DEFAULT_SETTINGS_PREFS,
  type DetailReturnTarget,
  GOAL_LABELS,
  type GymRoutine,
  type GymSessionLogPayload,
  isDemoScenario,
  type MobileDetailView,
  type MobileOverlay,
  type MobileTab,
  type MockStoreAction,
  type MockStoreState,
  type NutritionGoalMode,
  type NutritionSnapshot,
  type OnboardingPayload,
  type ScenarioId,
  type ScenarioProfile,
  type SessionLogEntry,
  type SettingsPrefs,
  type TrainingConfigPatch,
  type WeightLogEntry,
} from "./types";

const INITIAL_WEIGHT_ENTRIES: readonly WeightLogEntry[] = [
  {
    id: "w-1",
    weightKg: 73.2,
    bodyFatPct: 14.8,
    source: "Apple Salud",
    dateLabel: "Hoy 07:30",
  },
  {
    id: "w-2",
    weightKg: 73.3,
    bodyFatPct: 14.9,
    source: "Apple Salud",
    dateLabel: "Ayer 07:25",
  },
  {
    id: "w-3",
    weightKg: 73.5,
    bodyFatPct: 14.9,
    source: "Manual",
    dateLabel: "25 nov",
  },
  {
    id: "w-4",
    weightKg: 73.6,
    bodyFatPct: 15.0,
    source: "Apple Salud",
    dateLabel: "24 nov",
  },
];

export const NUTRITION_GOAL_CONFIG: Record<
  NutritionGoalMode,
  {
    label: string;
    shortDelta: string;
    kcalDelta: number;
    proteinDelta: number;
    carbsDelta: number;
    fatDelta: number;
    description: string;
  }
> = {
  cut: {
    label: "Definición",
    shortDelta: "−300 kcal",
    kcalDelta: 0,
    proteinDelta: 0,
    carbsDelta: 0,
    fatDelta: 0,
    description: "Déficit controlado (−300 kcal/día) priorizando proteína y rendimiento.",
  },
  maintain: {
    label: "Mantenimiento",
    shortDelta: "±0 kcal",
    kcalDelta: 300,
    proteinDelta: -6,
    carbsDelta: 60,
    fatDelta: 9,
    description: "Balance neutro para consolidar rendimiento y recuperación diaria.",
  },
  bulk: {
    label: "Volumen",
    shortDelta: "+250 kcal",
    kcalDelta: 550,
    proteinDelta: 8,
    carbsDelta: 105,
    fatDelta: 11,
    description: "Superávit moderado (+250 kcal/día) para apoyar hipertrofia y fuerza.",
  },
};

export function computeNutritionForGoal(
  base: NutritionSnapshot,
  mode: NutritionGoalMode,
  baseMode: NutritionGoalMode = "cut",
): NutritionSnapshot {
  const targetCfg = NUTRITION_GOAL_CONFIG[mode];
  const baseCfg = NUTRITION_GOAL_CONFIG[baseMode];
  const kcalDiff = targetCfg.kcalDelta - baseCfg.kcalDelta;
  const proteinDiff = targetCfg.proteinDelta - baseCfg.proteinDelta;
  const carbsDiff = targetCfg.carbsDelta - baseCfg.carbsDelta;
  const fatDiff = targetCfg.fatDelta - baseCfg.fatDelta;
  return {
    ...base,
    kcalTarget: Math.max(1500, base.kcalTarget + kcalDiff),
    kcalRest: Math.max(1400, base.kcalRest + kcalDiff),
    proteinG: Math.max(90, base.proteinG + proteinDiff),
    carbsG: Math.max(120, base.carbsG + carbsDiff),
    fatG: Math.max(45, base.fatG + fatDiff),
  };
}

function goalModeFromDeltaKcal(deltaKcal: number): NutritionGoalMode {
  if (deltaKcal <= -100) return "cut";
  if (deltaKcal >= 100) return "bulk";
  return "maintain";
}

export function createInitialMockState(
  scenarioId: ScenarioId = "hybrid_optimal",
  dataSource: PhoneDataSource = mockDataSource,
): MockStoreState {
  const baseProfile = dataSource.getScenarioProfile(scenarioId);
  const todayBriefing = dataSource.getTodayBriefing(scenarioId);

  const profile: ScenarioProfile = {
    ...baseProfile,
    briefing: todayBriefing,
    week1Days: baseProfile.week1Days,
  };

  return {
    activeScenarioId: scenarioId,
    activeTab: "resumen",
    activeOverlay: null,
    briefingStartSlide: null,
    activeDetail: null,
    detailReturnTo: "entreno",
    selectedRunHistoryId: null,
    selectedGymHistoryId: null,
    selectedRunningPreviewId: null,
    resumenTrainingPage: 0,
    profile,
    baseNutrition: structuredClone(profile.nutrition),
    nutritionGoalMode: "cut",
    nutritionGoalUserSelected: false,
    weightEntries: structuredClone([...INITIAL_WEIGHT_ENTRIES]),
    sessionLogs: [],
    todayIso: dataSource.getTodayIso(),
    settingsPrefs: structuredClone(DEFAULT_SETTINGS_PREFS),
    dashboard: null,
    dashboardStatus: isDemoScenarioId(scenarioId) ? "loading" : "idle",
    dashboardError: null,
    onboardingStatus: "idle",
    onboardingError: null,
    weeklyAdvanceStatus: "idle",
    weeklyAdvanceError: null,
    missedSessionStatus: todayBriefing.missedSessionAdjustment ? "ready" : "idle",
    missedSessionError: null,
    dailyDecisionStatus: "idle",
    dailyDecisionError: null,
    prescription: null,
    prescriptionStatus: "idle",
    prescriptionError: null,
    isRestMode: false,
    nutritionRecalculateStatus: "idle",
    nutritionRecalculateError: null,
    nutritionRecalculateLastVariant: null,
  };
}

function appendLog(
  state: MockStoreState,
  entry: Omit<SessionLogEntry, "id" | "dateLabel">,
): SessionLogEntry[] {
  const logs = state.sessionLogs;
  return [
    {
      ...entry,
      id: `log-${logs.length + 1}`,
      dateLabel: formatLongDateEs(displayTodayOf(state)),
    },
    ...logs,
  ];
}

function displayTodayOf(state: MockStoreState): string {
  return resolveDisplayTodayIso(state.activeScenarioId, state.todayIso);
}

/** Next `w-<n>` id: one above the highest numeric id, so ids stay unique after deletes. */
function nextWeightEntryId(entries: readonly WeightLogEntry[]): string {
  const highest = entries.reduce((max, entry) => {
    const match = /^w-(\d+)$/.exec(entry.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `w-${highest + 1}`;
}

function formatRaceDateLabel(isoDate: string | null): string | null {
  return formatShortRaceDate(isoDate);
}

function normalizeTrainingConfigPayload(
  profile: ScenarioProfile,
  patch: TrainingConfigPatch,
): OnboardingPayload {
  const nextFocus = patch.focus ?? profile.focus;
  const isGeneralFocus = nextFocus === "health" || nextFocus === "muscle";
  const rawGoal = patch.goal ?? profile.goal;
  const nextGoal = isGeneralFocus ? "fitness" : rawGoal === "fitness" ? "10k" : rawGoal;
  const rawRaceDate = patch.raceDate !== undefined ? patch.raceDate : profile.raceDate;
  const nextRaceDate = isGeneralFocus || nextGoal === "fitness" ? null : rawRaceDate;
  const nextAvailableDays =
    patch.availableDays && patch.availableDays.length > 0
      ? patch.availableDays
      : profile.availableDays;
  const candidateLongRun = patch.longRunDay ?? profile.longRunDay;
  const nextLongRunDay = nextAvailableDays.includes(candidateLongRun)
    ? candidateLongRun
    : (nextAvailableDays[nextAvailableDays.length - 1] ?? profile.longRunDay);
  const nextHasGymAccess =
    patch.hasGymAccess !== undefined ? patch.hasGymAccess : profile.hasGymAccess;

  return {
    focus: nextFocus,
    goal: nextGoal,
    raceDate: nextRaceDate,
    availableDays: nextAvailableDays,
    longRunDay: nextLongRunDay,
    hasGymAccess: nextHasGymAccess,
    runnerLevel: profile.runnerLevel,
    weeklyVolume: profile.weeklyVolume,
  };
}

export function createMockStoreReducer(
  dataSource: PhoneDataSource = mockDataSource,
): (state: MockStoreState, action: MockStoreAction) => MockStoreState {
  return function reduce(state: MockStoreState, action: MockStoreAction): MockStoreState {
    switch (action.type) {
      case "SWITCH_SCENARIO":
        return createInitialMockState(action.scenarioId, dataSource);

      case "RESET_SCENARIO":
        return createInitialMockState(state.activeScenarioId, dataSource);

      case "SET_TODAY":
        return state.todayIso === action.todayIso ? state : { ...state, todayIso: action.todayIso };

      case "SET_ACTIVE_TAB":
        return {
          ...state,
          activeTab: action.tab,
          activeOverlay: null,
          activeDetail: null,
          selectedRunHistoryId: null,
          selectedGymHistoryId: null,
          selectedRunningPreviewId: null,
        };

      case "SET_OVERLAY":
        return {
          ...state,
          activeOverlay: action.overlay,
          briefingStartSlide: action.startSlide ?? null,
        };

      case "SET_DETAIL":
        return {
          ...state,
          activeDetail: action.detail,
          detailReturnTo: action.returnTo ?? state.detailReturnTo,
          selectedRunHistoryId:
            action.runHistoryId !== undefined ? action.runHistoryId : state.selectedRunHistoryId,
          selectedGymHistoryId:
            action.gymHistoryId !== undefined ? action.gymHistoryId : state.selectedGymHistoryId,
          selectedRunningPreviewId:
            action.runningPreviewId !== undefined
              ? action.runningPreviewId
              : state.selectedRunningPreviewId,
        };

      case "SET_RESUMEN_TRAINING_PAGE":
        return { ...state, resumenTrainingPage: action.page };

      case "DECIDE_BRIEFING": {
        const { decision } = action;
        const currentBriefing = state.profile.briefing;
        // Guardrail: a safety veto never allows keeping the high-intensity plan as prescribed.
        if (currentBriefing.hasSafetyVeto && decision === "kept_plan") {
          return state;
        }

        const nextTodayTitle =
          decision === "kept_plan"
            ? currentBriefing.storedPlanTitle
            : currentBriefing.proposedTitle;

        const updatedDays = state.profile.week1Days.map((day) => {
          if (day.status !== "today" && day.status !== "reallocated") {
            return day;
          }
          return {
            ...day,
            title: nextTodayTitle,
            subtitle:
              decision === "kept_plan"
                ? "Plan original mantenido por elección del atleta"
                : decision === "accepted_change"
                  ? currentBriefing.hasSafetyVeto
                    ? "Ajustado por seguridad · Confirmado para hoy"
                    : "Cambio diario aceptado para hoy"
                  : day.subtitle,
          };
        });

        const logSummary =
          decision === "kept_plan"
            ? `Briefing: plan guardado mantenido (${currentBriefing.storedPlanTitle}).`
            : `Briefing: propuesta diaria aceptada (${currentBriefing.proposedTitle}).`;

        return {
          ...state,
          profile: {
            ...state.profile,
            briefing: {
              ...currentBriefing,
              decision,
            },
            week1Days: updatedDays,
          },
          sessionLogs: appendLog(state, {
            category: "briefing",
            summary: logSummary,
          }),
        };
      }

      case "START_DAILY_DECISION":
        return {
          ...state,
          dailyDecisionStatus: "submitting",
          dailyDecisionError: null,
        };

      case "CLEAR_DAILY_DECISION_ERROR":
        return {
          ...state,
          dailyDecisionStatus:
            state.dailyDecisionStatus === "error" ? "idle" : state.dailyDecisionStatus,
          dailyDecisionError: null,
        };

      case "FAIL_DAILY_DECISION":
        return {
          ...state,
          dailyDecisionStatus: "error",
          dailyDecisionError: action.errorMessage,
        };

      case "APPLY_DAILY_DECISION": {
        const { decision, outcome } = action;
        const currentBriefing = state.profile.briefing;

        // Guardrail: a safety veto never allows keeping the high-intensity plan as prescribed.
        if (currentBriefing.hasSafetyVeto && decision === "kept_plan") {
          return {
            ...state,
            dailyDecisionStatus: "idle",
            dailyDecisionError: null,
          };
        }

        if (decision === "logged_alternative") {
          const logDetail = outcome.log ?? undefined;
          const summary = logDetail
            ? formatAlternativeLogSummary(logDetail)
            : "Actividad alternativa registrada.";

          return {
            ...state,
            dailyDecisionStatus: "idle",
            dailyDecisionError: null,
            profile: {
              ...state.profile,
              briefing: {
                ...currentBriefing,
                adjustedBySafety: outcome.adjustedBySafety,
                decision: "logged_alternative",
                lastDecisionOutcome: outcome,
              },
            },
            sessionLogs: appendLog(state, {
              category: "alternative",
              summary,
              againstRecommendation: outcome.againstRecommendation,
              alternativeDetail: logDetail,
            }),
          };
        }

        const nextTodayTitle =
          decision === "kept_plan"
            ? currentBriefing.storedPlanTitle
            : currentBriefing.proposedTitle;
        const adjustedBySafety = outcome.adjustedBySafety;

        const updatedDays =
          currentBriefing.kind === "missed_session"
            ? state.profile.week1Days
            : state.profile.week1Days.map((day) => {
                if (day.status !== "today") {
                  return day;
                }
                return {
                  ...day,
                  title: nextTodayTitle,
                  storedPlanTitle: day.storedPlanTitle ?? currentBriefing.storedPlanTitle,
                  adjustedBySafety: adjustedBySafety || day.adjustedBySafety,
                  subtitle:
                    decision === "kept_plan"
                      ? "Plan original mantenido por elección del atleta"
                      : adjustedBySafety
                        ? "Ajustado por seguridad · Confirmado para hoy"
                        : "Cambio diario aceptado para hoy",
                };
              });

        const logSummary =
          decision === "kept_plan"
            ? `Briefing: plan guardado mantenido (${currentBriefing.storedPlanTitle}).`
            : `Briefing: propuesta diaria aceptada (${currentBriefing.proposedTitle}).`;

        return {
          ...state,
          dailyDecisionStatus: "idle",
          dailyDecisionError: null,
          profile: {
            ...state.profile,
            briefing: {
              ...currentBriefing,
              adjustedBySafety,
              decision,
              lastDecisionOutcome: outcome,
            },
            week1Days: updatedDays,
          },
          sessionLogs: appendLog(state, {
            category: "briefing",
            summary: logSummary,
          }),
        };
      }

      case "START_MISSED_SESSION_ADJUSTMENT":
        return {
          ...state,
          missedSessionStatus: "loading",
          missedSessionError: null,
        };

      case "APPLY_MISSED_SESSION_ADJUSTMENT":
        return {
          ...state,
          missedSessionStatus: "ready",
          missedSessionError: null,
          profile: {
            ...state.profile,
            briefing: {
              ...action.adjustment.briefing,
              missedSessionAdjustment: action.adjustment.detail,
            },
            week1Days: action.adjustment.week1Days,
          },
        };

      case "FAIL_MISSED_SESSION_ADJUSTMENT":
        return {
          ...state,
          missedSessionStatus: "error",
          missedSessionError: action.errorMessage,
        };

      case "START_PRESCRIPTION_LOAD":
        return {
          ...state,
          prescriptionStatus: "loading",
          prescriptionError: null,
        };

      case "APPLY_PRESCRIPTION_LOAD":
        return {
          ...state,
          prescription: action.prescription,
          prescriptionStatus: "ready",
          prescriptionError: null,
        };

      case "FAIL_PRESCRIPTION_LOAD":
        return {
          ...state,
          prescription: null,
          prescriptionStatus: "error",
          prescriptionError: action.errorMessage,
        };

      case "LOG_ALTERNATIVE_ACTIVITY": {
        const option = ALTERNATIVE_ACTIVITY_OPTIONS.find((item) => item.id === action.activityId);
        if (!option) return state;

        const againstRecommendation = state.profile.briefing.hasSafetyVeto && option.againstVeto;
        const summary = againstRecommendation
          ? `Actividad registrada contra la recomendación: ${option.label} (${option.durationLabel}).`
          : `Actividad alternativa registrada: ${option.label} (${option.durationLabel}).`;

        return {
          ...state,
          profile: {
            ...state.profile,
            briefing: {
              ...state.profile.briefing,
              decision: "logged_alternative",
            },
          },
          sessionLogs: appendLog(state, {
            category: "alternative",
            summary,
            againstRecommendation,
          }),
        };
      }

      case "SELECT_ROUTINE": {
        const routine = state.profile.savedRoutines.find((item) => item.id === action.routineId);
        if (!routine) return state;

        return {
          ...state,
          profile: {
            ...state.profile,
            activeRoutineId: routine.id,
          },
          sessionLogs: appendLog(state, {
            category: "gym",
            summary: `Rutina de gimnasio seleccionada: ${routine.name} (${routine.durationMin} min).`,
          }),
        };
      }

      case "CLONE_ROUTINE": {
        const exists = state.profile.savedRoutines.some((item) => item.id === action.routine.id);
        if (exists) {
          return {
            ...state,
            profile: {
              ...state.profile,
              activeRoutineId: action.routine.id,
            },
          };
        }
        return {
          ...state,
          profile: {
            ...state.profile,
            savedRoutines: [...state.profile.savedRoutines, action.routine],
            activeRoutineId: action.routine.id,
          },
          sessionLogs: appendLog(state, {
            category: "gym",
            summary: `Rutina añadida al catálogo personal: ${action.routine.name} (${action.routine.durationMin} min).`,
          }),
        };
      }

      case "UPDATE_TRAINING_CONFIG": {
        // CU-11 demo rule: demo profiles are strictly read-only.
        if (isDemoScenario(state.activeScenarioId)) {
          return state;
        }

        const normalized = normalizeTrainingConfigPayload(state.profile, action.patch);
        const {
          focus: nextFocus,
          goal: nextGoal,
          raceDate: nextRaceDate,
          availableDays: nextAvailableDays,
          longRunDay: nextLongRunDay,
          hasGymAccess: nextHasGymAccess,
        } = normalized;
        const refreshedPlan = action.preview;

        const nextGoalLabel = GOAL_LABELS[nextGoal];
        const nextRaceDateLabel = formatRaceDateLabel(nextRaceDate);
        const gymText = nextHasGymAccess ? "Gimnasio" : "Sin gimnasio";
        const dateText = nextRaceDateLabel ? ` (${nextRaceDateLabel})` : "";
        const daysUnit = nextAvailableDays.length === 1 ? "día" : "días";

        const nextPlanBlocks =
          refreshedPlan?.planBlocks ??
          buildPlanBlockSummary({
            goal: nextGoal,
            raceDate: nextRaceDate,
            currentBlock: state.profile.planBlocks.currentBlock,
          });
        const nextRoutines =
          refreshedPlan?.savedRoutines !== undefined
            ? refreshedPlan.savedRoutines
            : nextHasGymAccess
              ? state.profile.savedRoutines.length > 0
                ? state.profile.savedRoutines
                : structuredClone([...DEFAULT_STARTER_ROUTINES])
              : [];
        const nextActiveRoutineId = nextHasGymAccess
          ? (state.profile.activeRoutineId ?? nextRoutines[0]?.id ?? null)
          : null;

        return {
          ...state,
          profile: {
            ...state.profile,
            focus: nextFocus,
            goal: nextGoal,
            goalLabel: nextGoalLabel,
            raceDate: nextRaceDate,
            raceDateLabel: nextRaceDateLabel,
            availableDays: nextAvailableDays,
            longRunDay: nextLongRunDay,
            hasGymAccess: nextHasGymAccess,
            briefing: refreshedPlan?.briefing ?? state.profile.briefing,
            week1Days: refreshedPlan?.week1Days ?? state.profile.week1Days,
            fourWeekOutline: refreshedPlan
              ? enrichFourWeekOutline(refreshedPlan.fourWeekOutline)
              : state.profile.fourWeekOutline,
            planBlocks: nextPlanBlocks,
            planFlags: refreshedPlan?.flags ?? state.profile.planFlags,
            savedRoutines: nextRoutines,
            activeRoutineId: nextActiveRoutineId,
            profileSummary: `Objetivo ${nextGoalLabel}${dateText} · ${nextAvailableDays.length} ${daysUnit}/sem · ${gymText}`,
          },
          sessionLogs: appendLog(state, {
            category: "config",
            summary: `Configuración actualizada: ${nextGoalLabel}, ${nextAvailableDays.length} ${daysUnit}/sem, tirada larga ${nextLongRunDay}, ${gymText.toLowerCase()}.`,
          }),
        };
      }

      case "UPDATE_SETTINGS_PREFS":
        return {
          ...state,
          settingsPrefs: { ...state.settingsPrefs, ...action.patch },
        };

      case "LOG_GYM_SESSION": {
        const { payload } = action;
        const formattedVolume = new Intl.NumberFormat("es-ES").format(Math.round(payload.volumeKg));
        const summary = `Gimnasio completado: ${payload.routineName} (${payload.completedSets}/${payload.totalSets} series · ${formattedVolume} kg · sRPE ${payload.srpe}).`;

        return {
          ...state,
          profile: {
            ...state.profile,
            activeRoutineId: payload.routineId,
            lastActivityLabel: `${formatCompactWorkoutDateEs(displayTodayOf(state))} · ${payload.durationMin} min · sRPE ${payload.srpe}`,
            lastGymSession: payload,
          },
          sessionLogs: appendLog(state, {
            category: "gym",
            summary,
          }),
        };
      }

      case "START_ONBOARDING_PREVIEW":
        return {
          ...state,
          onboardingStatus: "submitting",
          onboardingError: null,
        };

      case "CLEAR_ONBOARDING_ERROR":
        return {
          ...state,
          onboardingStatus: state.onboardingStatus === "error" ? "idle" : state.onboardingStatus,
          onboardingError: null,
        };

      case "FAIL_ONBOARDING_PREVIEW":
        return {
          ...state,
          onboardingStatus: "error",
          onboardingError: action.errorMessage,
        };

      case "APPLY_ONBOARDING_PREVIEW": {
        const { payload, preview } = action;
        const nextGoalLabel = GOAL_LABELS[payload.goal];
        const nextRaceDateLabel = formatRaceDateLabel(payload.raceDate);
        const gymText = payload.hasGymAccess ? "Gimnasio" : "Sin gimnasio";
        const dateText = nextRaceDateLabel ? ` (${nextRaceDateLabel})` : "";
        const starterRoutines =
          preview.savedRoutines !== undefined
            ? preview.savedRoutines
            : payload.hasGymAccess
              ? structuredClone([...DEFAULT_STARTER_ROUTINES])
              : [];
        const firstRoutineId = starterRoutines[0]?.id ?? null;
        const nextPlanBlocks =
          preview.planBlocks ??
          buildPlanBlockSummary({
            goal: payload.goal,
            raceDate: payload.raceDate,
            currentBlock: 1,
          });
        const daysUnit = payload.availableDays.length === 1 ? "día" : "días";

        return {
          ...state,
          activeTab: "resumen",
          activeOverlay: null,
          onboardingStatus: "idle",
          onboardingError: null,
          weeklyAdvanceStatus: "idle",
          weeklyAdvanceError: null,
          isRestMode: false,
          nutritionRecalculateStatus: "idle",
          nutritionRecalculateError: null,
          nutritionRecalculateLastVariant: null,
          profile: {
            ...state.profile,
            focus: payload.focus,
            goal: payload.goal,
            goalLabel: nextGoalLabel,
            raceDate: payload.raceDate,
            raceDateLabel: nextRaceDateLabel,
            availableDays: payload.availableDays,
            longRunDay: payload.longRunDay,
            hasGymAccess: payload.hasGymAccess,
            runnerLevel: payload.runnerLevel,
            weeklyVolume: payload.weeklyVolume,
            onboardingCompleted: true,
            briefing: preview.briefing,
            week1Days: preview.week1Days,
            fourWeekOutline: enrichFourWeekOutline(preview.fourWeekOutline),
            planBlocks: nextPlanBlocks,
            planFlags: preview.flags,
            weeklyAdvanceContext: preview.weeklyAdvanceContext,
            lastWeeklyAdvance: undefined,
            savedRoutines: starterRoutines,
            activeRoutineId: firstRoutineId,
            profileSummary: `Objetivo ${nextGoalLabel}${dateText} · ${payload.availableDays.length} ${daysUnit}/sem · ${gymText}`,
          },
          sessionLogs: appendLog(state, {
            category: "onboarding",
            summary: `Alta inicial completada: ${nextGoalLabel}${dateText}, ${payload.availableDays.length} ${daysUnit}/sem, calibración Día 1 activa.`,
          }),
        };
      }

      case "START_WEEKLY_ADVANCE":
        return {
          ...state,
          weeklyAdvanceStatus: "submitting",
          weeklyAdvanceError: null,
        };

      case "CLEAR_WEEKLY_ADVANCE_ERROR":
        return {
          ...state,
          weeklyAdvanceStatus:
            state.weeklyAdvanceStatus === "error" ? "idle" : state.weeklyAdvanceStatus,
          weeklyAdvanceError: null,
        };

      case "FAIL_WEEKLY_ADVANCE":
        return {
          ...state,
          weeklyAdvanceStatus: "error",
          weeklyAdvanceError: action.errorMessage,
        };

      case "APPLY_WEEKLY_ADVANCE": {
        const { result } = action;
        const pct = Math.round(result.summary.volumeFactor * 100);
        return {
          ...state,
          weeklyAdvanceStatus: "idle",
          weeklyAdvanceError: null,
          profile: {
            ...state.profile,
            week1Days: result.week1Days,
            fourWeekOutline: enrichFourWeekOutline(result.fourWeekOutline),
            planBlocks: result.planBlocks,
            weeklyAdvanceContext: result.weeklyAdvanceContext,
            lastWeeklyAdvance: result.summary,
          },
          sessionLogs: appendLog(state, {
            category: "plan",
            summary: `Plan avanzado a ${result.summary.dateRange} (volumen ${pct} %).`,
          }),
        };
      }

      case "LOG_WEIGHT": {
        const roundedWeight = Math.round(action.weightKg * 10) / 10;
        const roundedFat = Math.round(action.bodyFatPct * 10) / 10;
        const source = action.syncAppleHealth ? "Apple Salud" : "Manual";
        const formattedWeight = new Intl.NumberFormat("es-ES", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }).format(roundedWeight);
        const nextEntry: WeightLogEntry = {
          id: nextWeightEntryId(state.weightEntries),
          weightKg: roundedWeight,
          bodyFatPct: roundedFat,
          source,
          dateLabel: `Hoy ${action.timeLabel}`,
        };

        return {
          ...state,
          weightEntries: [nextEntry, ...state.weightEntries],
          sessionLogs: appendLog(state, {
            category: "weight",
            summary: `Peso registrado: ${formattedWeight} kg (${source}).`,
          }),
        };
      }

      case "DELETE_WEIGHT_ENTRY": {
        if (state.weightEntries.length <= 1) return state;
        return {
          ...state,
          weightEntries: state.weightEntries.filter((entry) => entry.id !== action.id),
        };
      }

      case "UPDATE_NUTRITION_GOAL": {
        const baseMode: NutritionGoalMode = state.dashboard
          ? goalModeFromDeltaKcal(state.dashboard.nutrition.goalDeltaKcal.value)
          : "cut";
        const nextNutrition = computeNutritionForGoal(state.baseNutrition, action.mode, baseMode);
        const cfg = NUTRITION_GOAL_CONFIG[action.mode];
        const formattedKcal = new Intl.NumberFormat("es-ES").format(nextNutrition.kcalTarget);

        return {
          ...state,
          nutritionGoalMode: action.mode,
          nutritionGoalUserSelected: true,
          profile: {
            ...state.profile,
            nutrition: nextNutrition,
          },
          sessionLogs: appendLog(state, {
            category: "nutrition",
            summary: `Meta nutricional actualizada: ${cfg.label} (${formattedKcal} kcal/día).`,
          }),
        };
      }

      case "START_DASHBOARD_LOAD":
        return {
          ...state,
          dashboardStatus: "loading",
          dashboardError: null,
        };

      case "APPLY_DASHBOARD_LOAD": {
        const { dashboard } = action;
        const apiBaseMode = goalModeFromDeltaKcal(dashboard.nutrition.goalDeltaKcal.value);
        const apiBaseNutrition: NutritionSnapshot = {
          ...state.profile.nutrition,
          kcalTarget: dashboard.nutrition.plannedKcal.value,
          kcalRest: dashboard.nutrition.restKcal.value,
          proteinG: dashboard.nutrition.targetProteinG.value,
          carbsG: dashboard.nutrition.targetCarbsG.value,
          fatG: dashboard.nutrition.targetFatG.value,
        };
        const effectiveMode = state.nutritionGoalUserSelected
          ? state.nutritionGoalMode
          : apiBaseMode;
        const effectiveNutrition = state.nutritionGoalUserSelected
          ? computeNutritionForGoal(apiBaseNutrition, effectiveMode, apiBaseMode)
          : apiBaseNutrition;

        return {
          ...state,
          dashboard,
          dashboardStatus: "ready",
          dashboardError: null,
          baseNutrition: apiBaseNutrition,
          nutritionGoalMode: effectiveMode,
          profile: {
            ...syncProfileMetricsFromDashboard(state.profile, dashboard),
            nutrition: state.isRestMode ? state.profile.nutrition : effectiveNutrition,
          },
        };
      }

      case "FAIL_DASHBOARD_LOAD":
        return {
          ...state,
          dashboard: null,
          dashboardStatus: "error",
          dashboardError: action.errorMessage,
        };

      case "START_NUTRITION_RECALCULATION":
        return {
          ...state,
          nutritionRecalculateStatus: "submitting",
          nutritionRecalculateError: null,
          nutritionRecalculateLastVariant: action.planVariant,
        };

      case "CLEAR_NUTRITION_RECALCULATION_ERROR":
        return {
          ...state,
          nutritionRecalculateStatus:
            state.nutritionRecalculateStatus === "error"
              ? "idle"
              : state.nutritionRecalculateStatus,
          nutritionRecalculateError: null,
        };

      case "FAIL_NUTRITION_RECALCULATION":
        return {
          ...state,
          nutritionRecalculateStatus: "error",
          nutritionRecalculateError: action.errorMessage,
        };

      case "APPLY_NUTRITION_RECALCULATION": {
        const formattedKcal = new Intl.NumberFormat("es-ES").format(action.nutrition.kcalTarget);
        const nextDecision =
          action.isRestMode && state.profile.briefing.decision === "accepted_change"
            ? "pending"
            : state.profile.briefing.decision;
        const summary = action.isRestMode
          ? `Día de descanso total activado: ${formattedKcal} kcal · ${action.nutrition.carbsG} g CH (sin escritura en BD).`
          : `Sesión restaurada: ${formattedKcal} kcal · ${action.nutrition.carbsG} g CH.`;

        return {
          ...state,
          isRestMode: action.isRestMode,
          nutritionRecalculateStatus: "idle",
          nutritionRecalculateError: null,
          profile: {
            ...state.profile,
            nutrition: action.nutrition,
            briefing: {
              ...state.profile.briefing,
              decision: nextDecision,
            },
          },
          sessionLogs: appendLog(state, {
            category: "nutrition",
            summary,
          }),
        };
      }
    }
  };
}

export const mockStoreReducer = createMockStoreReducer(mockDataSource);

export interface SetDetailOptions {
  returnTo?: DetailReturnTarget;
  runHistoryId?: string | null;
  gymHistoryId?: string | null;
  runningPreviewId?: string | null;
}

export interface MockStoreContextValue {
  state: MockStoreState;
  /** The data source today (YYYY-MM-DD) that race dates and plan previews count from. */
  todayIso: string;
  /** The day this profile's date labels use: the API as_of for demos, `todayIso` for the user. */
  displayTodayIso: string;
  switchScenario: (scenarioId: ScenarioId) => void;
  resetScenario: () => void;
  setActiveTab: (tab: MobileTab) => void;
  setOverlay: (overlay: MobileOverlay, options?: { startSlide?: BriefingSlideId }) => void;
  setDetail: (detail: MobileDetailView | null, options?: SetDetailOptions) => void;
  setResumenTrainingPage: (page: number) => void;
  loadMissedSessionAdjustment: () => Promise<boolean>;
  loadPrescription: (planVariant?: ApiPlanVariant) => Promise<boolean>;
  decideBriefing: (
    decision: Exclude<BriefingDecision, "pending" | "logged_alternative">,
  ) => Promise<boolean>;
  logAlternativeActivity: (submission: AlternativeActivitySubmission) => Promise<boolean>;
  clearDailyDecisionError: () => void;
  logGymSession: (payload: GymSessionLogPayload) => void;
  selectRoutine: (routineId: string) => void;
  cloneRoutine: (routine: GymRoutine) => void;
  updateTrainingConfig: (patch: TrainingConfigPatch) => Promise<void>;
  completeOnboarding: (payload: OnboardingPayload) => Promise<void>;
  clearOnboardingError: () => void;
  advanceWeeklyPlan: (requestOverride?: Partial<PlanAdvanceRequest>) => Promise<void>;
  clearWeeklyAdvanceError: () => void;
  logWeight: (weightKg: number, bodyFatPct: number, syncAppleHealth: boolean) => void;
  deleteWeightEntry: (id: string) => void;
  updateNutritionGoal: (mode: NutritionGoalMode) => void;
  recalculateDayNutrition: (planVariant: ApiPlanVariant) => Promise<boolean>;
  clearNutritionRecalculateError: () => void;
  updateSettingsPrefs: (patch: Partial<SettingsPrefs>) => void;
  reloadDashboard: () => Promise<void>;
}

const MockStoreContext = createContext<MockStoreContextValue | null>(null);

export interface MockStoreProviderProps {
  initialScenarioId?: ScenarioId;
  dataSource?: PhoneDataSource;
  children: ReactNode;
}

export function MockStoreProvider({
  initialScenarioId = "hybrid_optimal",
  dataSource = mockDataSource,
  children,
}: MockStoreProviderProps) {
  const reducer = useMemo(() => createMockStoreReducer(dataSource), [dataSource]);
  const [state, dispatch] = useReducer(
    reducer,
    { scenarioId: initialScenarioId, dataSource },
    ({ scenarioId, dataSource: source }) => createInitialMockState(scenarioId, source),
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const onboardingRequestIdRef = useRef(0);
  const weeklyAdvanceRequestIdRef = useRef(0);
  const profileRef = useRef(state.profile);
  profileRef.current = state.profile;
  const missedRequestIdRef = useRef(0);
  const dailyDecisionRequestIdRef = useRef(0);
  const prescriptionRequestIdRef = useRef(0);
  const dashboardRequestIdRef = useRef(0);
  const nutritionRecalculateRequestIdRef = useRef(0);
  const [dashboardFetchTick, setDashboardFetchTick] = useState(0);

  // A dashboard request still in flight when the provider unmounts must not dispatch.
  useEffect(() => {
    const requestIds = dashboardRequestIdRef;
    return () => {
      requestIds.current += 1;
    };
  }, []);

  const fetchDashboardForScenario = useCallback(
    async (scenarioId: ScenarioId): Promise<void> => {
      if (!isDemoScenarioId(scenarioId)) {
        return;
      }
      dashboardRequestIdRef.current += 1;
      const requestId = dashboardRequestIdRef.current;
      dispatch({ type: "START_DASHBOARD_LOAD" });
      try {
        const dashboard = await dataSource.getDashboard(scenarioId);
        if (requestId !== dashboardRequestIdRef.current) return;
        dispatch({ type: "APPLY_DASHBOARD_LOAD", dashboard });
      } catch (error) {
        if (requestId !== dashboardRequestIdRef.current) return;
        const errorMessage = userFacingErrorMessage(error, DASHBOARD_NETWORK_ERROR_MESSAGE);
        dispatch({ type: "FAIL_DASHBOARD_LOAD", errorMessage });
      }
    },
    [dataSource],
  );

  // Triggered on initial mount, scenario change, and session reset.
  const activeScenarioId = state.activeScenarioId;
  // biome-ignore lint/correctness/useExhaustiveDependencies: dashboardFetchTick intentionally re-triggers fetch on reset
  useEffect(() => {
    void fetchDashboardForScenario(activeScenarioId);
  }, [activeScenarioId, dashboardFetchTick, fetchDashboardForScenario]);

  const reloadDashboard = useCallback(async (): Promise<void> => {
    await fetchDashboardForScenario(stateRef.current.activeScenarioId);
  }, [fetchDashboardForScenario]);

  const switchScenario = useCallback((scenarioId: ScenarioId) => {
    onboardingRequestIdRef.current += 1;
    weeklyAdvanceRequestIdRef.current += 1;
    missedRequestIdRef.current += 1;
    dailyDecisionRequestIdRef.current += 1;
    prescriptionRequestIdRef.current += 1;
    dashboardRequestIdRef.current += 1;
    nutritionRecalculateRequestIdRef.current += 1;
    dispatch({ type: "SWITCH_SCENARIO", scenarioId });
    setDashboardFetchTick((tick) => tick + 1);
  }, []);

  const resetScenario = useCallback(() => {
    onboardingRequestIdRef.current += 1;
    weeklyAdvanceRequestIdRef.current += 1;
    missedRequestIdRef.current += 1;
    dailyDecisionRequestIdRef.current += 1;
    prescriptionRequestIdRef.current += 1;
    dashboardRequestIdRef.current += 1;
    nutritionRecalculateRequestIdRef.current += 1;
    dispatch({ type: "RESET_SCENARIO" });
    setDashboardFetchTick((tick) => tick + 1);
  }, []);

  const setActiveTab = useCallback((tab: MobileTab) => {
    dispatch({ type: "SET_ACTIVE_TAB", tab });
  }, []);

  const setOverlay = useCallback(
    (overlay: MobileOverlay, options?: { startSlide?: BriefingSlideId }) => {
      dispatch({ type: "SET_OVERLAY", overlay, startSlide: options?.startSlide });
    },
    [],
  );

  const setDetail = useCallback((detail: MobileDetailView | null, options?: SetDetailOptions) => {
    dispatch({
      type: "SET_DETAIL",
      detail,
      returnTo: options?.returnTo,
      runHistoryId: options?.runHistoryId,
      gymHistoryId: options?.gymHistoryId,
      runningPreviewId: options?.runningPreviewId,
    });
  }, []);

  const setResumenTrainingPage = useCallback((page: number) => {
    dispatch({ type: "SET_RESUMEN_TRAINING_PAGE", page });
  }, []);

  const loadMissedSessionAdjustment = useCallback(async (): Promise<boolean> => {
    missedRequestIdRef.current += 1;
    const requestId = missedRequestIdRef.current;
    const currentProfile = stateRef.current.profile;
    const request = currentProfile.missedSessionRequest ?? DEMO_INICIO_MISSED_SESSION_REQUEST;

    dispatch({ type: "START_MISSED_SESSION_ADJUSTMENT" });
    try {
      const adjustment = await dataSource.replaceMissedSession({
        request,
        week1Days: currentProfile.week1Days,
        briefing: currentProfile.briefing,
      });
      if (requestId !== missedRequestIdRef.current) return false;
      dispatch({ type: "APPLY_MISSED_SESSION_ADJUSTMENT", adjustment });
      return true;
    } catch (error) {
      if (requestId !== missedRequestIdRef.current) return false;
      const errorMessage = userFacingErrorMessage(error, MISSED_SESSION_NETWORK_ERROR_MESSAGE);
      dispatch({ type: "FAIL_MISSED_SESSION_ADJUSTMENT", errorMessage });
      return false;
    }
  }, [dataSource]);

  const loadPrescription = useCallback(
    async (planVariant?: ApiPlanVariant): Promise<boolean> => {
      const userId = resolveDemoUserId(stateRef.current.activeScenarioId);
      if (!userId) {
        return false;
      }

      prescriptionRequestIdRef.current += 1;
      const requestId = prescriptionRequestIdRef.current;

      dispatch({ type: "START_PRESCRIPTION_LOAD" });
      try {
        const prescription = await dataSource.getPrescription({
          userId,
          planVariant,
        });
        if (requestId !== prescriptionRequestIdRef.current) return false;
        dispatch({ type: "APPLY_PRESCRIPTION_LOAD", prescription });
        return true;
      } catch (error) {
        if (requestId !== prescriptionRequestIdRef.current) return false;
        const errorMessage = userFacingErrorMessage(error, PRESCRIPTION_NETWORK_ERROR_MESSAGE);
        dispatch({ type: "FAIL_PRESCRIPTION_LOAD", errorMessage });
        return false;
      }
    },
    [dataSource],
  );

  const decideBriefing = useCallback(
    async (
      decision: Exclude<BriefingDecision, "pending" | "logged_alternative">,
    ): Promise<boolean> => {
      const currentProfile = stateRef.current.profile;
      if (currentProfile.briefing.hasSafetyVeto && decision === "kept_plan") {
        return false;
      }

      dailyDecisionRequestIdRef.current += 1;
      const requestId = dailyDecisionRequestIdRef.current;
      const decisionContext = currentProfile.dailyDecisionContext ?? {
        savedKind: "easy_run" as const,
        safetyFlags: [],
      };

      dispatch({ type: "START_DAILY_DECISION" });
      try {
        const outcome = await dataSource.decideDaily({
          savedKind: decisionContext.savedKind,
          safetyFlags: decisionContext.safetyFlags,
          decision: decision === "kept_plan" ? "decline" : "accept",
        });
        if (requestId !== dailyDecisionRequestIdRef.current) return false;
        dispatch({ type: "APPLY_DAILY_DECISION", decision, outcome });
        return true;
      } catch (error) {
        if (requestId !== dailyDecisionRequestIdRef.current) return false;
        const errorMessage = userFacingErrorMessage(error, DAILY_DECISION_NETWORK_ERROR_MESSAGE);
        dispatch({ type: "FAIL_DAILY_DECISION", errorMessage });
        return false;
      }
    },
    [dataSource],
  );

  const logAlternativeActivity = useCallback(
    async (submission: AlternativeActivitySubmission): Promise<boolean> => {
      const currentProfile = stateRef.current.profile;
      dailyDecisionRequestIdRef.current += 1;
      const requestId = dailyDecisionRequestIdRef.current;
      const decisionContext = currentProfile.dailyDecisionContext ?? {
        savedKind: "easy_run" as const,
        safetyFlags: [],
      };

      dispatch({ type: "START_DAILY_DECISION" });
      try {
        const outcome = await dataSource.decideDaily({
          savedKind: decisionContext.savedKind,
          safetyFlags: decisionContext.safetyFlags,
          decision: "decline",
          alternative: submission,
        });
        if (requestId !== dailyDecisionRequestIdRef.current) return false;
        dispatch({
          type: "APPLY_DAILY_DECISION",
          decision: "logged_alternative",
          outcome,
          alternativeSubmission: submission,
        });
        return true;
      } catch (error) {
        if (requestId !== dailyDecisionRequestIdRef.current) return false;
        const errorMessage = userFacingErrorMessage(error, DAILY_DECISION_NETWORK_ERROR_MESSAGE);
        dispatch({ type: "FAIL_DAILY_DECISION", errorMessage });
        return false;
      }
    },
    [dataSource],
  );

  const clearDailyDecisionError = useCallback(() => {
    dispatch({ type: "CLEAR_DAILY_DECISION_ERROR" });
  }, []);

  const logGymSession = useCallback((payload: GymSessionLogPayload) => {
    dispatch({ type: "LOG_GYM_SESSION", payload });
  }, []);

  const selectRoutine = useCallback((routineId: string) => {
    dispatch({ type: "SELECT_ROUTINE", routineId });
  }, []);

  const cloneRoutine = useCallback((routine: GymRoutine) => {
    dispatch({ type: "CLONE_ROUTINE", routine });
  }, []);

  const updateTrainingConfig = useCallback(
    async (patch: TrainingConfigPatch): Promise<void> => {
      const current = stateRef.current;
      if (isDemoScenario(current.activeScenarioId)) {
        return;
      }
      onboardingRequestIdRef.current += 1;
      const requestId = onboardingRequestIdRef.current;
      const previewPayload = normalizeTrainingConfigPayload(current.profile, patch);
      const preview = await dataSource.previewColdStartPlan(previewPayload);
      if (requestId !== onboardingRequestIdRef.current) return;
      dispatch({ type: "UPDATE_TRAINING_CONFIG", patch, preview });
    },
    [dataSource],
  );

  const completeOnboarding = useCallback(
    async (payload: OnboardingPayload): Promise<void> => {
      onboardingRequestIdRef.current += 1;
      const requestId = onboardingRequestIdRef.current;
      dispatch({ type: "START_ONBOARDING_PREVIEW" });
      try {
        const preview = await dataSource.previewColdStartPlan(payload);
        if (requestId !== onboardingRequestIdRef.current) return;
        dispatch({ type: "APPLY_ONBOARDING_PREVIEW", payload, preview });
      } catch (error) {
        if (requestId !== onboardingRequestIdRef.current) return;
        const errorMessage = userFacingErrorMessage(error, PLAN_PREVIEW_NETWORK_ERROR_MESSAGE);
        dispatch({ type: "FAIL_ONBOARDING_PREVIEW", errorMessage });
      }
    },
    [dataSource],
  );

  const clearOnboardingError = useCallback(() => {
    dispatch({ type: "CLEAR_ONBOARDING_ERROR" });
  }, []);

  const advanceWeeklyPlan = useCallback(
    async (requestOverride?: Partial<PlanAdvanceRequest>): Promise<void> => {
      weeklyAdvanceRequestIdRef.current += 1;
      const requestId = weeklyAdvanceRequestIdRef.current;
      dispatch({ type: "START_WEEKLY_ADVANCE" });
      try {
        const result = await dataSource.advanceWeeklyPlan({
          profile: profileRef.current,
          requestOverride,
          weeklyHistory: stateRef.current.dashboard?.weeklyHistory.value,
        });
        if (requestId !== weeklyAdvanceRequestIdRef.current) return;
        dispatch({ type: "APPLY_WEEKLY_ADVANCE", result });
      } catch (error) {
        if (requestId !== weeklyAdvanceRequestIdRef.current) return;
        const errorMessage = userFacingErrorMessage(error, PLAN_ADVANCE_NETWORK_ERROR_MESSAGE);
        dispatch({ type: "FAIL_WEEKLY_ADVANCE", errorMessage });
      }
    },
    [dataSource],
  );

  const clearWeeklyAdvanceError = useCallback(() => {
    dispatch({ type: "CLEAR_WEEKLY_ADVANCE_ERROR" });
  }, []);

  const logWeight = useCallback(
    (weightKg: number, bodyFatPct: number, syncAppleHealth: boolean) => {
      const timeLabel = resolveWeighInTime(stateRef.current.activeScenarioId, new Date());
      dispatch({ type: "LOG_WEIGHT", weightKg, bodyFatPct, syncAppleHealth, timeLabel });
    },
    [],
  );

  const deleteWeightEntry = useCallback((id: string) => {
    dispatch({ type: "DELETE_WEIGHT_ENTRY", id });
  }, []);

  const updateNutritionGoal = useCallback((mode: NutritionGoalMode) => {
    dispatch({ type: "UPDATE_NUTRITION_GOAL", mode });
  }, []);

  const recalculateDayNutrition = useCallback(
    async (planVariant: ApiPlanVariant): Promise<boolean> => {
      nutritionRecalculateRequestIdRef.current += 1;
      const requestId = nutritionRecalculateRequestIdRef.current;
      const current = stateRef.current;

      dispatch({ type: "START_NUTRITION_RECALCULATION", planVariant });
      try {
        const result = await dataSource.recalculateNutrition({
          scenarioId: current.activeScenarioId,
          planVariant,
          currentNutrition: current.profile.nutrition,
        });
        if (requestId !== nutritionRecalculateRequestIdRef.current) return false;
        dispatch({
          type: "APPLY_NUTRITION_RECALCULATION",
          isRestMode: result.isRestMode,
          nutrition: result.nutrition,
        });
        return true;
      } catch (error) {
        if (requestId !== nutritionRecalculateRequestIdRef.current) return false;
        const errorMessage = userFacingErrorMessage(
          error,
          NUTRITION_RECALCULATE_NETWORK_ERROR_MESSAGE,
        );
        dispatch({ type: "FAIL_NUTRITION_RECALCULATION", errorMessage });
        return false;
      }
    },
    [dataSource],
  );

  const clearNutritionRecalculateError = useCallback(() => {
    dispatch({ type: "CLEAR_NUTRITION_RECALCULATION_ERROR" });
  }, []);

  const updateSettingsPrefs = useCallback((patch: Partial<SettingsPrefs>) => {
    dispatch({ type: "UPDATE_SETTINGS_PREFS", patch });
  }, []);

  // Read on every render so a session left open past midnight moves to the new day.
  const todayIso = dataSource.getTodayIso();
  const displayTodayIso = resolveDisplayTodayIso(state.activeScenarioId, todayIso);
  useEffect(() => {
    dispatch({ type: "SET_TODAY", todayIso });
  }, [todayIso]);

  const value = useMemo<MockStoreContextValue>(
    () => ({
      state,
      todayIso,
      displayTodayIso,
      switchScenario,
      resetScenario,
      setActiveTab,
      setOverlay,
      setDetail,
      setResumenTrainingPage,
      loadMissedSessionAdjustment,
      loadPrescription,
      decideBriefing,
      logAlternativeActivity,
      clearDailyDecisionError,
      logGymSession,
      selectRoutine,
      cloneRoutine,
      updateTrainingConfig,
      completeOnboarding,
      clearOnboardingError,
      advanceWeeklyPlan,
      clearWeeklyAdvanceError,
      logWeight,
      deleteWeightEntry,
      updateNutritionGoal,
      recalculateDayNutrition,
      clearNutritionRecalculateError,
      updateSettingsPrefs,
      reloadDashboard,
    }),
    [
      state,
      todayIso,
      displayTodayIso,
      switchScenario,
      resetScenario,
      setActiveTab,
      setOverlay,
      setDetail,
      setResumenTrainingPage,
      loadMissedSessionAdjustment,
      loadPrescription,
      decideBriefing,
      logAlternativeActivity,
      clearDailyDecisionError,
      logGymSession,
      selectRoutine,
      cloneRoutine,
      updateTrainingConfig,
      completeOnboarding,
      clearOnboardingError,
      advanceWeeklyPlan,
      clearWeeklyAdvanceError,
      logWeight,
      deleteWeightEntry,
      updateNutritionGoal,
      recalculateDayNutrition,
      clearNutritionRecalculateError,
      updateSettingsPrefs,
      reloadDashboard,
    ],
  );

  return <MockStoreContext.Provider value={value}>{children}</MockStoreContext.Provider>;
}

export function useMockStore(): MockStoreContextValue {
  const context = useContext(MockStoreContext);
  if (!context) {
    throw new Error("useMockStore must be used inside MockStoreProvider.");
  }
  return context;
}
