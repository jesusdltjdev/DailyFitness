import type {
  AcwrStatus,
  AdvanceOutlineWeek,
  AdvanceReason,
  Alternative as ApiAlternative,
  Citation as ApiCitation,
  DecisionStatus as ApiDecisionStatus,
  DropReason as ApiDropReason,
  Effort as ApiEffort,
  PlannedSessionKind as ApiPlannedSessionKind,
  PlanVariant as ApiPlanVariant,
  PrescriptionDiscipline as ApiPrescriptionDiscipline,
  ReplaceMissedRequest as ApiReplaceMissedRequest,
  SafetyFlag as ApiSafetyFlag,
  ZoneCeiling as ApiZoneCeiling,
  WeekKind,
} from "../api/client";
import { formatLongDateEs } from "./data/chartDateAxis";
import type { DashboardViewModel } from "./data/dashboardMapper";
import { CANONICAL_MOCK_DATE_ISO } from "./onboarding/dateUtils";

export const CANONICAL_MOCK_DATE = formatLongDateEs(CANONICAL_MOCK_DATE_ISO);
export const CANONICAL_WEEK_RANGE = "30 nov – 6 dic 2026";
export const CANONICAL_RACE_DATE_ISO = "2027-04-18";
export const CANONICAL_RACE_DATE_LABEL = "18 abr 2027";

export const MOBILE_AI_NOTICE = "Generado por IA · Orientación deportiva, no consejo médico";
export const SESSION_ONLY_NOTICE =
  "Cambios guardados solo en esta sesión. Al recargar la página se reinicia el estado sin escribir en base de datos.";

export type ScenarioId =
  | "hybrid_optimal"
  | "fatigue_veto"
  | "moderate_change"
  | "missed_session"
  | "onboarding";

export type MobileTab = "resumen" | "salud" | "entreno" | "nutricion";

export type MobileOverlay =
  | null
  | "briefing"
  | "perfil"
  | "config_entrenamiento"
  | "conexiones_salud"
  | "resumen_semanal"
  | "unidades_notificaciones"
  | "privacidad_cuenta";

export type NotificationPrefKey =
  | "briefing"
  | "trainingReminder"
  | "fuelingAlert"
  | "gymRestEnd"
  | "fatigueReschedule";

/** Session-only Settings preferences shown on Hub_Perfil_Ajustes and its detail screens. */
export interface SettingsPrefs {
  distanceUnit: "km" | "mi";
  weightUnit: "kg" | "lb";
  energyUnit: "kcal" | "kJ";
  temperatureUnit: "C" | "F";
  briefingTime: string;
  notifications: Record<NotificationPrefKey, boolean>;
  quietHours: boolean;
  weekStart: "lunes" | "domingo";
  calendarSync: boolean;
}

export const DEFAULT_SETTINGS_PREFS: SettingsPrefs = {
  distanceUnit: "km",
  weightUnit: "kg",
  energyUnit: "kcal",
  temperatureUnit: "C",
  briefingTime: "07:30",
  notifications: {
    briefing: true,
    trainingReminder: true,
    fuelingAlert: true,
    gymRestEnd: true,
    fatigueReschedule: true,
  },
  quietHours: true,
  weekStart: "lunes",
  calendarSync: true,
};

export type MobileDetailView =
  | "consistency_calendar"
  | "sleep_detail"
  | "hrv_detail"
  | "resting_hr_detail"
  | "weight_detail"
  | "fueling_detail"
  | "running_pre_session"
  | "routines_catalog"
  | "activity_history"
  | "run_session_detail"
  | "post_gym_summary"
  | "live_gym";

export type DetailReturnTarget = "entreno" | "resumen" | "activity_history" | "routines_catalog";

export type NutritionGoalMode = "cut" | "maintain" | "bulk";

export interface WeightLogEntry {
  id: string;
  weightKg: number;
  bodyFatPct: number;
  source: string;
  dateLabel: string;
}

export type AthleteFocus = "health" | "muscle" | "run" | "hybrid";

export type TrainingGoal = "5k" | "10k" | "half" | "marathon" | "hyrox" | "fitness";

export type RunnerLevel = "beginner" | "intermediate" | "experienced";

export type WeeklyVolumeRange = "0_10" | "10_25" | "25_40" | "40_plus";

export type WeekdayKey = "L" | "M" | "X" | "J" | "V" | "S" | "D";

export type MuscleGroupTag =
  | "chest"
  | "back"
  | "shoulders"
  | "arms"
  | "core"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves";

export type EquipmentTag =
  | "barbell"
  | "dumbbell"
  | "cable"
  | "machine"
  | "bodyweight"
  | "kettlebell";

export type SessionType = "run" | "strength" | "hybrid" | "rest";

export type DayStatus = "completed" | "today" | "planned" | "rest" | "missed" | "reallocated";

export type BriefingKind =
  | "optimal"
  | "safety_veto"
  | "moderate_change"
  | "missed_session"
  | "cold_start";

export type BriefingDecision = "pending" | "accepted_change" | "kept_plan" | "logged_alternative";

export type AlternativeActivityId =
  | "easy_walk_20"
  | "mobility_20"
  | "easy_run_z2_30"
  | "gym_light_35"
  | "total_rest";

export type AlternativeEffortLevel = "suave" | "medio" | "exigente" | "maximo";

export interface AlternativeActivitySubmission {
  activityId: AlternativeActivityId;
  durationMin: number;
  effort: AlternativeEffortLevel;
}

export interface DailyDecisionContext {
  savedKind: ApiPlannedSessionKind;
  safetyFlags: readonly ApiSafetyFlag[];
}

export interface DailyDecisionAlternativeLog {
  alternative: ApiAlternative;
  durationMin: number;
  effort: ApiEffort;
  againstRecommendation: boolean;
}

export interface DailyDecisionOutcome {
  savedKind: ApiPlannedSessionKind;
  proposedKind: ApiPlannedSessionKind;
  adjustedBySafety: boolean;
  againstRecommendation: boolean;
  log: DailyDecisionAlternativeLog | null;
  storedPlanChanged: boolean;
}

export interface CoachPrescription {
  userId: string;
  prescriptionDate: string;
  planVariant: ApiPlanVariant;
  decisionStatus: ApiDecisionStatus;
  discipline: ApiPrescriptionDiscipline;
  sessionTitle: string;
  durationMin: number;
  targetIntensity: string;
  maxAllowedZone: ApiZoneCeiling;
  safetyFlags: ApiSafetyFlag[];
  coachRationale: string;
  aiDisclaimer: string;
  citations: ApiCitation[];
  fromFallback: boolean;
}

export type AccentTone = "running" | "hr" | "strength" | "nutrition";

export interface GymExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroupTag;
  equipment: EquipmentTag;
  sets: number;
  reps: string;
  restSec: number;
}

export interface GymRoutine {
  id: string;
  name: string;
  isCustom: boolean;
  muscleGroups: MuscleGroupTag[];
  durationMin: number;
  totalSets: number;
  exercises: GymExercise[];
}

export interface DayPlanItem {
  dayKey: WeekdayKey;
  dayNumber: number;
  dateLabel: string;
  status: DayStatus;
  sessionType: SessionType;
  title: string;
  subtitle: string;
  durationMin: number;
  storedPlanTitle?: string;
  adjustedBySafety?: boolean;
  reallocatedFrom?: WeekdayKey;
}

export type WeekPhase = "detailed" | "load" | "load_plus" | "deload" | "taper";

export interface WeekOutline {
  weekNumber: 1 | 2 | 3 | 4;
  dateRange: string;
  focusLabel: string;
  summary: string;
  isDetailed: boolean;
  /** Short chip heading shown in EntrenoTab (e.g. "Sem 1 · 7 d", "Sem 2"). */
  chipTitle?: string;
  /** Structured week phase driving chip subtitle and MonthlyPlanSheet badge. */
  phase?: WeekPhase;
  /** User-facing Spanish phase label (e.g. "Detallada", "Carga", "Carga +", "Descarga", "Taper"). */
  phaseLabel?: string;
  /** Whether this week is a marked taper week before race day. */
  isTaperWeek?: boolean;
}

export type BlockStripStatus = "completed" | "current" | "upcoming" | "taper";

export interface PlanBlockStep {
  blockNumber: number;
  code: string;
  label: string;
  status: BlockStripStatus;
}

export interface PlanTaperMarker {
  blockNumber: number;
  dateRangeLabel: string;
  weeksCount: 1 | 2;
  goalShortLabel: string;
}

export interface PlanBlockSummary {
  currentBlock: number;
  totalBlocks: number;
  cadenceLabel: string;
  blocks: readonly PlanBlockStep[];
  taper: PlanTaperMarker | null;
}

export interface PlanPreviewFlagsSummary {
  shortNotice: boolean;
  fewDays: boolean;
  safetyAdjustedToday: boolean;
}

export type WeeklyAdvanceReasonTone = "neutral" | "info" | "caution" | "taper";

export interface WeeklyAdvanceReasonChip {
  code: AdvanceReason;
  label: string;
  tone: WeeklyAdvanceReasonTone;
}

export interface WeeklyAdvanceContext {
  acwrStatus: AcwrStatus;
  currentWeekStartIso: string;
  currentWeekKind: WeekKind;
  currentWeekVolumeFactor: number;
  consecutiveBuildWeeks: number;
  upcomingOutline: AdvanceOutlineWeek[];
  /** Up to 12 weeks of systemic load (AU), oldest first; 0 means no data for that week. */
  weeklyLoadAu: number[];
}

export interface WeeklyAdvanceSummary {
  weekStartIso: string;
  dateRange: string;
  kind: WeekKind;
  volumeFactor: number;
  keepIntensity: boolean;
  reasons: WeeklyAdvanceReasonChip[];
  historyWeeksUsed: number;
  finishedSessionsDone: number;
  finishedSessionsPlanned: number;
  canAdvanceAgain: boolean;
}

export interface WeeklyAdvanceResult {
  week1Days: DayPlanItem[];
  fourWeekOutline: WeekOutline[];
  planBlocks: PlanBlockSummary;
  weeklyAdvanceContext: WeeklyAdvanceContext;
  summary: WeeklyAdvanceSummary;
}

export interface PlanPreview {
  week1Days: DayPlanItem[];
  fourWeekOutline: WeekOutline[];
  briefing: DailyBriefingState;
  planBlocks?: PlanBlockSummary;
  savedRoutines?: GymRoutine[];
  flags?: PlanPreviewFlagsSummary;
  weeklyAdvanceContext?: WeeklyAdvanceContext;
}

export interface MissedSessionAdjustmentBase {
  missedDayKey: WeekdayKey;
  missedDayLabel: string;
  missedSessionTitle: string;
  gymUntouchedNote: string;
  manualMoveLaterNote: string;
}

export interface ReallocatedMissedSessionDetail extends MissedSessionAdjustmentBase {
  outcome: "reallocated";
  targetDayKey: WeekdayKey;
  targetDayLabel: string;
  reallocatedTitle: string;
  reallocatedSummary: string;
  discardedMinorSession?: {
    title: string;
    reason: string;
  };
}

export interface DiscardedMissedSessionDetail extends MissedSessionAdjustmentBase {
  outcome: "discarded";
  dropReason?: ApiDropReason;
  noCompensationReason: string;
}

export type MissedSessionOutcome = ReallocatedMissedSessionDetail | DiscardedMissedSessionDetail;

export interface MissedSessionAdjustment {
  week1Days: DayPlanItem[];
  briefing: DailyBriefingState;
  detail: MissedSessionOutcome;
}

export interface FitnessBreakdown {
  total: number;
  statusLabel: string;
  rest: number;
  activity: number;
  nutrition: number;
}

export interface HealthSnapshot {
  sleepDurationLabel: string;
  sleepDeltaLabel: string;
  sleepScore: number;
  hrvMs: number;
  hrvStatusLabel: string;
  hrvRangeLabel: string;
  restingHrBpm: number;
  bodyBattery: number;
  stressAvg: number;
  acwrLabel: string;
  recoverySummary: string;
}

export interface NutritionSnapshot {
  kcalTarget: number;
  kcalRest: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  hydrationL: string;
  preWorkoutNote: string;
  postWorkoutNote: string;
  trainingExtraKcal?: number;
  weeklyBankAdjKcal?: number;
  preWorkoutChoRangeG?: [number, number];
  intraWorkoutChoRangeGPerH?: [number, number];
  postWorkoutChoRangeG?: [number, number];
  postWorkoutProG?: number;
  redsFloorTriggered?: boolean;
}

export interface DailyBriefingState {
  kind: BriefingKind;
  badgeLabel: string;
  headline: string;
  proposedTitle: string;
  storedPlanTitle: string;
  rationale: string;
  hasSafetyVeto: boolean;
  adjustedBySafety?: boolean;
  decision: BriefingDecision;
  canKeepPlan: boolean;
  affectedDetail?: string;
  missedSessionAdjustment?: MissedSessionOutcome;
  lastDecisionOutcome?: DailyDecisionOutcome;
}

export interface GymSessionLogPayload {
  routineId: string;
  routineName: string;
  completedSets: number;
  totalSets: number;
  volumeKg: number;
  durationMin: number;
  srpe: 6 | 7 | 8 | 9 | 10;
}

export interface SessionLogEntry {
  id: string;
  dateLabel: string;
  category:
    | "briefing"
    | "gym"
    | "config"
    | "onboarding"
    | "alternative"
    | "weight"
    | "nutrition"
    | "plan";
  summary: string;
  againstRecommendation?: boolean;
  alternativeDetail?: DailyDecisionAlternativeLog;
}

export interface ChecklistItem {
  title: string;
  detail: string;
}

export interface OnboardingPayload {
  focus: AthleteFocus;
  goal: TrainingGoal;
  raceDate: string | null;
  availableDays: WeekdayKey[];
  longRunDay: WeekdayKey;
  hasGymAccess: boolean;
  runnerLevel: RunnerLevel;
  weeklyVolume: WeeklyVolumeRange;
  connectedSources?: {
    appleHealth: boolean;
    garminManual: boolean;
    googleCalendar: boolean;
  };
}

export interface TrainingConfigPatch {
  focus?: AthleteFocus;
  goal?: TrainingGoal;
  raceDate?: string | null;
  availableDays?: WeekdayKey[];
  longRunDay?: WeekdayKey;
  hasGymAccess?: boolean;
}

export interface ScenarioProfile {
  id: ScenarioId;
  shortName: string;
  displayName: string;
  initials: string;
  badgeLabel: string;
  accentTone: AccentTone;
  cardSubtitle: string;
  cardDescription: string;
  profileSummary: string;
  focus: AthleteFocus;
  goal: TrainingGoal;
  goalLabel: string;
  raceDate: string | null;
  raceDateLabel: string | null;
  runnerLevel: RunnerLevel;
  weeklyVolume: WeeklyVolumeRange;
  availableDays: WeekdayKey[];
  longRunDay: WeekdayKey;
  hasGymAccess: boolean;
  isColdStart: boolean;
  onboardingCompleted: boolean;
  fitness: FitnessBreakdown;
  health: HealthSnapshot;
  nutrition: NutritionSnapshot;
  briefing: DailyBriefingState;
  dailyDecisionContext?: DailyDecisionContext;
  missedSessionRequest?: ApiReplaceMissedRequest;
  week1Days: DayPlanItem[];
  fourWeekOutline: WeekOutline[];
  planBlocks: PlanBlockSummary;
  planFlags?: PlanPreviewFlagsSummary;
  weeklyAdvanceContext?: WeeklyAdvanceContext;
  lastWeeklyAdvance?: WeeklyAdvanceSummary;
  savedRoutines: GymRoutine[];
  activeRoutineId: string | null;
  lastActivityLabel: string;
  lastGymSession?: GymSessionLogPayload;
  checklist: ChecklistItem[];
}

export interface MockStoreState {
  activeScenarioId: ScenarioId;
  activeTab: MobileTab;
  activeOverlay: MobileOverlay;
  activeDetail: MobileDetailView | null;
  detailReturnTo?: DetailReturnTarget;
  selectedRunHistoryId?: string | null;
  selectedGymHistoryId?: string | null;
  selectedRunningPreviewId?: string | null;
  /** Selected slide of the Resumen "Entrenamiento" pager; survives opening a detail. */
  resumenTrainingPage?: number;
  profile: ScenarioProfile;
  baseNutrition: NutritionSnapshot;
  nutritionGoalMode: NutritionGoalMode;
  nutritionGoalUserSelected?: boolean;
  weightEntries: WeightLogEntry[];
  sessionLogs: SessionLogEntry[];
  /** The data source today (YYYY-MM-DD); user-created profiles date their labels with it. */
  todayIso: string;
  settingsPrefs: SettingsPrefs;
  dashboard: DashboardViewModel | null;
  dashboardStatus: "idle" | "loading" | "ready" | "error";
  dashboardError: string | null;
  onboardingStatus: "idle" | "submitting" | "error";
  onboardingError: string | null;
  weeklyAdvanceStatus?: "idle" | "submitting" | "error";
  weeklyAdvanceError?: string | null;
  missedSessionStatus: "idle" | "loading" | "ready" | "error";
  missedSessionError: string | null;
  dailyDecisionStatus: "idle" | "submitting" | "error";
  dailyDecisionError: string | null;
  prescription: CoachPrescription | null;
  prescriptionStatus: "idle" | "loading" | "ready" | "error";
  prescriptionError: string | null;
  isRestMode: boolean;
  nutritionRecalculateStatus: "idle" | "submitting" | "error";
  nutritionRecalculateError: string | null;
  nutritionRecalculateLastVariant: ApiPlanVariant | null;
}

export type MockStoreAction =
  | { type: "SWITCH_SCENARIO"; scenarioId: ScenarioId }
  | { type: "RESET_SCENARIO" }
  | { type: "SET_TODAY"; todayIso: string }
  | { type: "SET_ACTIVE_TAB"; tab: MobileTab }
  | { type: "SET_OVERLAY"; overlay: MobileOverlay }
  | {
      type: "SET_DETAIL";
      detail: MobileDetailView | null;
      returnTo?: DetailReturnTarget;
      runHistoryId?: string | null;
      gymHistoryId?: string | null;
      runningPreviewId?: string | null;
    }
  | { type: "SET_RESUMEN_TRAINING_PAGE"; page: number }
  | { type: "DECIDE_BRIEFING"; decision: Exclude<BriefingDecision, "pending"> }
  | { type: "START_DAILY_DECISION" }
  | {
      type: "APPLY_DAILY_DECISION";
      decision: Exclude<BriefingDecision, "pending">;
      outcome: DailyDecisionOutcome;
      alternativeSubmission?: AlternativeActivitySubmission;
    }
  | { type: "FAIL_DAILY_DECISION"; errorMessage: string }
  | { type: "CLEAR_DAILY_DECISION_ERROR" }
  | { type: "START_MISSED_SESSION_ADJUSTMENT" }
  | { type: "APPLY_MISSED_SESSION_ADJUSTMENT"; adjustment: MissedSessionAdjustment }
  | { type: "FAIL_MISSED_SESSION_ADJUSTMENT"; errorMessage: string }
  | { type: "START_PRESCRIPTION_LOAD" }
  | { type: "APPLY_PRESCRIPTION_LOAD"; prescription: CoachPrescription }
  | { type: "FAIL_PRESCRIPTION_LOAD"; errorMessage: string }
  | { type: "SELECT_ROUTINE"; routineId: string }
  | { type: "CLONE_ROUTINE"; routine: GymRoutine }
  | {
      type: "UPDATE_TRAINING_CONFIG";
      patch: TrainingConfigPatch;
      preview?: PlanPreview;
    }
  | { type: "UPDATE_SETTINGS_PREFS"; patch: Partial<SettingsPrefs> }
  | { type: "START_ONBOARDING_PREVIEW" }
  | { type: "APPLY_ONBOARDING_PREVIEW"; payload: OnboardingPayload; preview: PlanPreview }
  | { type: "FAIL_ONBOARDING_PREVIEW"; errorMessage: string }
  | { type: "CLEAR_ONBOARDING_ERROR" }
  | { type: "START_WEEKLY_ADVANCE" }
  | { type: "APPLY_WEEKLY_ADVANCE"; result: WeeklyAdvanceResult }
  | { type: "FAIL_WEEKLY_ADVANCE"; errorMessage: string }
  | { type: "CLEAR_WEEKLY_ADVANCE_ERROR" }
  | {
      type: "LOG_ALTERNATIVE_ACTIVITY";
      activityId: AlternativeActivityId;
      durationMin?: number;
      effort?: AlternativeEffortLevel;
    }
  | { type: "LOG_GYM_SESSION"; payload: GymSessionLogPayload }
  | {
      type: "LOG_WEIGHT";
      weightKg: number;
      bodyFatPct: number;
      syncAppleHealth: boolean;
      /** "HH:MM" of the weigh-in, read from the clock by the action creator. */
      timeLabel: string;
    }
  | { type: "DELETE_WEIGHT_ENTRY"; id: string }
  | { type: "UPDATE_NUTRITION_GOAL"; mode: NutritionGoalMode }
  | { type: "START_DASHBOARD_LOAD" }
  | { type: "APPLY_DASHBOARD_LOAD"; dashboard: DashboardViewModel }
  | { type: "FAIL_DASHBOARD_LOAD"; errorMessage: string }
  | { type: "START_NUTRITION_RECALCULATION"; planVariant: ApiPlanVariant }
  | {
      type: "APPLY_NUTRITION_RECALCULATION";
      isRestMode: boolean;
      nutrition: NutritionSnapshot;
    }
  | { type: "FAIL_NUTRITION_RECALCULATION"; errorMessage: string }
  | { type: "CLEAR_NUTRITION_RECALCULATION_ERROR" };

export const ALL_WEEKDAYS: readonly WeekdayKey[] = ["L", "M", "X", "J", "V", "S", "D"];

export const WEEKDAY_NAMES: Record<WeekdayKey, string> = {
  L: "Lunes",
  M: "Martes",
  X: "Miércoles",
  J: "Jueves",
  V: "Viernes",
  S: "Sábado",
  D: "Domingo",
};

export const FOCUS_LABELS: Record<AthleteFocus, string> = {
  health: "Salud general",
  muscle: "Ganar músculo",
  run: "Running",
  hybrid: "Híbrido (Running + Fuerza)",
};

export const GOAL_LABELS: Record<TrainingGoal, string> = {
  "5k": "5K",
  "10k": "10K",
  half: "Media maratón (21K)",
  marathon: "Maratón (42K)",
  hyrox: "Hyrox",
  fitness: "Salud y fitness",
};

export const RUNNER_LEVEL_LABELS: Record<RunnerLevel, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  experienced: "Experimentado",
};

export const WEEKLY_VOLUME_LABELS: Record<WeeklyVolumeRange, string> = {
  "0_10": "0–10 km/sem",
  "10_25": "10–25 km/sem",
  "25_40": "25–40 km/sem",
  "40_plus": "40+ km/sem",
};

export const ALTERNATIVE_ACTIVITY_OPTIONS: ReadonlyArray<{
  id: AlternativeActivityId;
  label: string;
  durationLabel: string;
  againstVeto: boolean;
}> = [
  {
    id: "total_rest",
    label: "Descanso completo",
    durationLabel: "0 min",
    againstVeto: false,
  },
  {
    id: "mobility_20",
    label: "Movilidad y estiramientos suaves",
    durationLabel: "20 min",
    againstVeto: false,
  },
  {
    id: "easy_walk_20",
    label: "Caminata aeróbica suave",
    durationLabel: "25 min",
    againstVeto: false,
  },
  {
    id: "easy_run_z2_30",
    label: "Rodaje suave Z2",
    durationLabel: "30 min",
    againstVeto: false,
  },
  {
    id: "gym_light_35",
    label: "Fuerza completa de gimnasio",
    durationLabel: "35 min",
    againstVeto: true,
  },
];

export function isDemoScenario(scenarioId: ScenarioId): boolean {
  return scenarioId !== "onboarding";
}
