export const CANONICAL_MOCK_DATE = "Viernes, 4 de diciembre de 2026";
export const CANONICAL_WEEK_RANGE = "30 nov – 6 dic 2026";
export const CANONICAL_RACE_DATE_ISO = "2027-04-18";
export const CANONICAL_RACE_DATE_LABEL = "18 abr 2027";

export const MOBILE_AI_NOTICE = "Orientación deportiva generada con IA, no consejo médico.";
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

export interface AlternativeActivityLogPayload {
  activityId: AlternativeActivityId;
  durationMin: number;
  distanceKm?: number | null;
  effort: AlternativeEffortLevel;
}

export interface AlternativeActivityRecord {
  activityId: AlternativeActivityId;
  durationMin: number;
  distanceKm: number | null;
  effort: AlternativeEffortLevel;
  summaryLine: string;
  againstRecommendation: boolean;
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

export interface PlanPreview {
  week1Days: DayPlanItem[];
  fourWeekOutline: WeekOutline[];
  briefing: DailyBriefingState;
  planBlocks?: PlanBlockSummary;
  savedRoutines?: GymRoutine[];
  flags?: PlanPreviewFlagsSummary;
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
  noCompensationReason: string;
}

export type MissedSessionOutcome = ReallocatedMissedSessionDetail | DiscardedMissedSessionDetail;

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
}

export interface DailyBriefingState {
  kind: BriefingKind;
  badgeLabel: string;
  headline: string;
  proposedTitle: string;
  storedPlanTitle: string;
  rationale: string;
  hasSafetyVeto: boolean;
  decision: BriefingDecision;
  canKeepPlan: boolean;
  affectedDetail?: string;
  missedSessionAdjustment?: MissedSessionOutcome;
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
  category: "briefing" | "gym" | "config" | "onboarding" | "alternative" | "weight" | "nutrition";
  summary: string;
  againstRecommendation?: boolean;
  alternativeRecord?: AlternativeActivityRecord;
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
  week1Days: DayPlanItem[];
  fourWeekOutline: WeekOutline[];
  planBlocks: PlanBlockSummary;
  planFlags?: PlanPreviewFlagsSummary;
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
  profile: ScenarioProfile;
  baseNutrition: NutritionSnapshot;
  nutritionGoalMode: NutritionGoalMode;
  weightEntries: WeightLogEntry[];
  sessionLogs: SessionLogEntry[];
  settingsPrefs: SettingsPrefs;
  onboardingStatus: "idle" | "submitting" | "error";
  onboardingError: string | null;
}

export type MockStoreAction =
  | { type: "SWITCH_SCENARIO"; scenarioId: ScenarioId }
  | { type: "RESET_SCENARIO" }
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
  | { type: "DECIDE_BRIEFING"; decision: Exclude<BriefingDecision, "pending"> }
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
  | {
      type: "LOG_ALTERNATIVE_ACTIVITY";
      activityId: AlternativeActivityId;
      durationMin?: number;
      distanceKm?: number | null;
      effort?: AlternativeEffortLevel;
    }
  | { type: "LOG_GYM_SESSION"; payload: GymSessionLogPayload }
  | {
      type: "LOG_WEIGHT";
      weightKg: number;
      bodyFatPct: number;
      syncAppleHealth: boolean;
    }
  | { type: "DELETE_WEIGHT_ENTRY"; id: string }
  | { type: "UPDATE_NUTRITION_GOAL"; mode: NutritionGoalMode };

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

export const ALTERNATIVE_DURATION_MIN = 0;
export const ALTERNATIVE_DURATION_MAX = 120;
export const ALTERNATIVE_DURATION_STEP = 5;

export const ALTERNATIVE_DISTANCE_MIN = 0;
export const ALTERNATIVE_DISTANCE_MAX = 50;
export const ALTERNATIVE_DISTANCE_STEP = 0.5;

export const ALTERNATIVE_EFFORT_OPTIONS: ReadonlyArray<{
  id: AlternativeEffortLevel;
  label: string;
  highEffort: boolean;
}> = [
  { id: "suave", label: "Suave", highEffort: false },
  { id: "medio", label: "Medio", highEffort: false },
  { id: "exigente", label: "Exigente", highEffort: true },
  { id: "maximo", label: "Máximo", highEffort: true },
];

export const ALTERNATIVE_EFFORT_LABELS: Record<AlternativeEffortLevel, string> = {
  suave: "Suave",
  medio: "Medio",
  exigente: "Exigente",
  maximo: "Máximo",
};

export interface AlternativeActivityOption {
  id: AlternativeActivityId;
  label: string;
  shortLabel: string;
  durationLabel: string;
  defaultDurationMin: number;
  defaultDistanceKm: number | null;
  supportsDistance: boolean;
  againstVeto: boolean;
}

export const ALTERNATIVE_ACTIVITY_OPTIONS: ReadonlyArray<AlternativeActivityOption> = [
  {
    id: "total_rest",
    label: "Descanso completo",
    shortLabel: "Descanso",
    durationLabel: "0 min",
    defaultDurationMin: 0,
    defaultDistanceKm: null,
    supportsDistance: false,
    againstVeto: false,
  },
  {
    id: "mobility_20",
    label: "Movilidad y estiramientos suaves",
    shortLabel: "Movilidad",
    durationLabel: "20 min",
    defaultDurationMin: 20,
    defaultDistanceKm: null,
    supportsDistance: false,
    againstVeto: false,
  },
  {
    id: "easy_walk_20",
    label: "Caminata aeróbica suave",
    shortLabel: "Caminata",
    durationLabel: "25 min",
    defaultDurationMin: 25,
    defaultDistanceKm: null,
    supportsDistance: false,
    againstVeto: false,
  },
  {
    id: "easy_run_z2_30",
    label: "Rodaje suave Z2",
    shortLabel: "Carrera",
    durationLabel: "30 min",
    defaultDurationMin: 30,
    defaultDistanceKm: 5.5,
    supportsDistance: true,
    againstVeto: false,
  },
  {
    id: "gym_light_35",
    label: "Fuerza completa de gimnasio",
    shortLabel: "Gimnasio",
    durationLabel: "35 min",
    defaultDurationMin: 35,
    defaultDistanceKm: null,
    supportsDistance: false,
    againstVeto: true,
  },
];

export function isDemoScenario(scenarioId: ScenarioId): boolean {
  return scenarioId !== "onboarding";
}

export function clampAlternativeDuration(minutes: number): number {
  const clamped = Math.max(ALTERNATIVE_DURATION_MIN, Math.min(ALTERNATIVE_DURATION_MAX, minutes));
  return Math.round(clamped / ALTERNATIVE_DURATION_STEP) * ALTERNATIVE_DURATION_STEP;
}

export function clampAlternativeDistance(km: number): number {
  const clamped = Math.max(ALTERNATIVE_DISTANCE_MIN, Math.min(ALTERNATIVE_DISTANCE_MAX, km));
  return Math.round(clamped / ALTERNATIVE_DISTANCE_STEP) * ALTERNATIVE_DISTANCE_STEP;
}

export function formatAlternativeDistanceKm(km: number): string {
  return `${new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(km)} km`;
}

export function formatAlternativeSummary(payload: AlternativeActivityLogPayload): string {
  const option = ALTERNATIVE_ACTIVITY_OPTIONS.find((item) => item.id === payload.activityId);
  const shortLabel = option?.shortLabel ?? payload.activityId;
  const duration = clampAlternativeDuration(payload.durationMin);
  const effortLabel = ALTERNATIVE_EFFORT_LABELS[payload.effort];
  const parts: string[] = [shortLabel, `${duration} min`];

  if (option?.supportsDistance && payload.distanceKm != null && payload.distanceKm > 0) {
    parts.push(formatAlternativeDistanceKm(clampAlternativeDistance(payload.distanceKm)));
  }

  parts.push(`Esfuerzo ${effortLabel}`);
  return parts.join(" · ");
}

export function isAlternativeAgainstRecommendation(
  hasSafetyVeto: boolean,
  payload: AlternativeActivityLogPayload,
): boolean {
  if (!hasSafetyVeto) return false;
  const option = ALTERNATIVE_ACTIVITY_OPTIONS.find((item) => item.id === payload.activityId);
  return Boolean(
    option?.againstVeto || payload.effort === "exigente" || payload.effort === "maximo",
  );
}
