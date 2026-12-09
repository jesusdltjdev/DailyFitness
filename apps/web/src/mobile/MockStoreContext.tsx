import { createContext, type ReactNode, useCallback, useContext, useMemo, useReducer } from "react";
import { buildColdStartPlan, formatShortRaceDate } from "./onboarding/coldStartPlan";
import { createScenarioProfile, DEFAULT_STARTER_ROUTINES } from "./scenarios";
import {
  ALTERNATIVE_ACTIVITY_OPTIONS,
  type AlternativeActivityId,
  type BriefingDecision,
  CANONICAL_MOCK_DATE,
  GOAL_LABELS,
  type GymSessionLogPayload,
  type MobileOverlay,
  type MobileTab,
  type MockStoreAction,
  type MockStoreState,
  type OnboardingPayload,
  type ScenarioId,
  type SessionLogEntry,
  type TrainingConfigPatch,
} from "./types";

function createInitialState(scenarioId: ScenarioId = "hybrid_optimal"): MockStoreState {
  return {
    activeScenarioId: scenarioId,
    activeTab: "resumen",
    activeOverlay: null,
    profile: createScenarioProfile(scenarioId),
    sessionLogs: [],
  };
}

function appendLog(
  logs: SessionLogEntry[],
  entry: Omit<SessionLogEntry, "id" | "dateLabel">,
): SessionLogEntry[] {
  return [
    {
      ...entry,
      id: `log-${logs.length + 1}`,
      dateLabel: CANONICAL_MOCK_DATE,
    },
    ...logs,
  ];
}

function formatRaceDateLabel(isoDate: string | null): string | null {
  return formatShortRaceDate(isoDate);
}

export function mockStoreReducer(state: MockStoreState, action: MockStoreAction): MockStoreState {
  switch (action.type) {
    case "SWITCH_SCENARIO":
      return createInitialState(action.scenarioId);

    case "RESET_SCENARIO":
      return createInitialState(state.activeScenarioId);

    case "SET_ACTIVE_TAB":
      return {
        ...state,
        activeTab: action.tab,
        activeOverlay: null,
      };

    case "SET_OVERLAY":
      return {
        ...state,
        activeOverlay: action.overlay,
      };

    case "DECIDE_BRIEFING": {
      const { decision } = action;
      const currentBriefing = state.profile.briefing;
      // Guardrail: a safety veto never allows keeping the high-intensity plan as prescribed.
      if (currentBriefing.hasSafetyVeto && decision === "kept_plan") {
        return state;
      }

      const nextTodayTitle =
        decision === "kept_plan" ? currentBriefing.storedPlanTitle : currentBriefing.proposedTitle;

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
        sessionLogs: appendLog(state.sessionLogs, {
          category: "briefing",
          summary: logSummary,
        }),
      };
    }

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
        sessionLogs: appendLog(state.sessionLogs, {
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
        sessionLogs: appendLog(state.sessionLogs, {
          category: "gym",
          summary: `Rutina de gimnasio seleccionada: ${routine.name} (${routine.durationMin} min).`,
        }),
      };
    }

    case "UPDATE_TRAINING_CONFIG": {
      const nextGoal = action.patch.goal ?? state.profile.goal;
      const nextRaceDate =
        action.patch.raceDate !== undefined ? action.patch.raceDate : state.profile.raceDate;
      const nextAvailableDays =
        action.patch.availableDays && action.patch.availableDays.length > 0
          ? action.patch.availableDays
          : state.profile.availableDays;
      const nextLongRunDay = action.patch.longRunDay ?? state.profile.longRunDay;
      const nextHasGymAccess =
        action.patch.hasGymAccess !== undefined
          ? action.patch.hasGymAccess
          : state.profile.hasGymAccess;

      const nextGoalLabel = GOAL_LABELS[nextGoal];
      const nextRaceDateLabel = formatRaceDateLabel(nextRaceDate);
      const gymText = nextHasGymAccess ? "Gimnasio" : "Sin gimnasio";
      const dateText = nextRaceDateLabel ? ` (${nextRaceDateLabel})` : "";

      return {
        ...state,
        profile: {
          ...state.profile,
          goal: nextGoal,
          goalLabel: nextGoalLabel,
          raceDate: nextRaceDate,
          raceDateLabel: nextRaceDateLabel,
          availableDays: nextAvailableDays,
          longRunDay: nextLongRunDay,
          hasGymAccess: nextHasGymAccess,
          profileSummary: `Objetivo ${nextGoalLabel}${dateText} · ${nextAvailableDays.length} días/sem · ${gymText}`,
        },
        sessionLogs: appendLog(state.sessionLogs, {
          category: "config",
          summary: `Configuración actualizada: ${nextGoalLabel}, ${nextAvailableDays.length} días/sem, tirada larga ${nextLongRunDay}, ${gymText.toLowerCase()}.`,
        }),
      };
    }

    case "LOG_GYM_SESSION": {
      const { payload } = action;
      const formattedVolume = new Intl.NumberFormat("es-ES").format(Math.round(payload.volumeKg));
      const summary = `Gimnasio completado: ${payload.routineName} (${payload.completedSets}/${payload.totalSets} series · ${formattedVolume} kg · sRPE ${payload.srpe}).`;

      return {
        ...state,
        profile: {
          ...state.profile,
          activeRoutineId: payload.routineId,
          lastActivityLabel: `Vie, 4 dic · ${payload.durationMin} min · sRPE ${payload.srpe}`,
          lastGymSession: payload,
        },
        sessionLogs: appendLog(state.sessionLogs, {
          category: "gym",
          summary,
        }),
      };
    }

    case "COMPLETE_ONBOARDING": {
      const { payload } = action;
      const nextGoalLabel = GOAL_LABELS[payload.goal];
      const nextRaceDateLabel = formatRaceDateLabel(payload.raceDate);
      const gymText = payload.hasGymAccess ? "Gimnasio" : "Sin gimnasio";
      const dateText = nextRaceDateLabel ? ` (${nextRaceDateLabel})` : "";
      const coldStartPlan = buildColdStartPlan(payload);
      const starterRoutines = payload.hasGymAccess
        ? structuredClone([...DEFAULT_STARTER_ROUTINES])
        : [];
      const firstRoutineId = starterRoutines[0]?.id ?? null;

      return {
        ...state,
        activeTab: "resumen",
        activeOverlay: null,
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
          briefing: coldStartPlan.briefing,
          week1Days: coldStartPlan.week1Days,
          fourWeekOutline: coldStartPlan.fourWeekOutline,
          savedRoutines: starterRoutines,
          activeRoutineId: firstRoutineId,
          profileSummary: `Objetivo ${nextGoalLabel}${dateText} · ${payload.availableDays.length} días/sem · ${gymText}`,
        },
        sessionLogs: appendLog(state.sessionLogs, {
          category: "onboarding",
          summary: `Alta inicial completada: ${nextGoalLabel}${dateText}, ${payload.availableDays.length} días/sem, calibración Día 1 activa.`,
        }),
      };
    }
  }
}

export interface MockStoreContextValue {
  state: MockStoreState;
  switchScenario: (scenarioId: ScenarioId) => void;
  resetScenario: () => void;
  setActiveTab: (tab: MobileTab) => void;
  setOverlay: (overlay: MobileOverlay) => void;
  decideBriefing: (decision: Exclude<BriefingDecision, "pending">) => void;
  logAlternativeActivity: (activityId: AlternativeActivityId) => void;
  logGymSession: (payload: GymSessionLogPayload) => void;
  selectRoutine: (routineId: string) => void;
  updateTrainingConfig: (patch: TrainingConfigPatch) => void;
  completeOnboarding: (payload: OnboardingPayload) => void;
}

const MockStoreContext = createContext<MockStoreContextValue | null>(null);

interface MockStoreProviderProps {
  initialScenarioId?: ScenarioId;
  children: ReactNode;
}

export function MockStoreProvider({
  initialScenarioId = "hybrid_optimal",
  children,
}: MockStoreProviderProps) {
  const [state, dispatch] = useReducer(mockStoreReducer, initialScenarioId, createInitialState);

  const switchScenario = useCallback((scenarioId: ScenarioId) => {
    dispatch({ type: "SWITCH_SCENARIO", scenarioId });
  }, []);

  const resetScenario = useCallback(() => {
    dispatch({ type: "RESET_SCENARIO" });
  }, []);

  const setActiveTab = useCallback((tab: MobileTab) => {
    dispatch({ type: "SET_ACTIVE_TAB", tab });
  }, []);

  const setOverlay = useCallback((overlay: MobileOverlay) => {
    dispatch({ type: "SET_OVERLAY", overlay });
  }, []);

  const decideBriefing = useCallback((decision: Exclude<BriefingDecision, "pending">) => {
    dispatch({ type: "DECIDE_BRIEFING", decision });
  }, []);

  const logAlternativeActivity = useCallback((activityId: AlternativeActivityId) => {
    dispatch({ type: "LOG_ALTERNATIVE_ACTIVITY", activityId });
  }, []);

  const logGymSession = useCallback((payload: GymSessionLogPayload) => {
    dispatch({ type: "LOG_GYM_SESSION", payload });
  }, []);

  const selectRoutine = useCallback((routineId: string) => {
    dispatch({ type: "SELECT_ROUTINE", routineId });
  }, []);

  const updateTrainingConfig = useCallback((patch: TrainingConfigPatch) => {
    dispatch({ type: "UPDATE_TRAINING_CONFIG", patch });
  }, []);

  const completeOnboarding = useCallback((payload: OnboardingPayload) => {
    dispatch({ type: "COMPLETE_ONBOARDING", payload });
  }, []);

  const value = useMemo<MockStoreContextValue>(
    () => ({
      state,
      switchScenario,
      resetScenario,
      setActiveTab,
      setOverlay,
      decideBriefing,
      logAlternativeActivity,
      logGymSession,
      selectRoutine,
      updateTrainingConfig,
      completeOnboarding,
    }),
    [
      state,
      switchScenario,
      resetScenario,
      setActiveTab,
      setOverlay,
      decideBriefing,
      logAlternativeActivity,
      logGymSession,
      selectRoutine,
      updateTrainingConfig,
      completeOnboarding,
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
