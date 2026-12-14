import type { EquipmentTag, GymRoutine, MuscleGroupTag } from "../types";

export type RunningFilterId = "suave_z2" | "progresivo" | "tempo" | "vo2_max" | "larga";

export interface RunningCatalogItem {
  id: string;
  filter: RunningFilterId;
  badge: string;
  title: string;
  subtitle: string;
  durationMin: number;
  distanceKm: string;
  paceLabel: string;
  hrRangeLabel: string;
  loadDelta: number;
  warmupLabel: string;
  mainBlockTitle: string;
  repsCount: number;
  repWorkLabel: string;
  repRecoveryLabel: string;
  cooldownLabel: string;
  fuelPreLabel: string;
  fuelIntraLabel: string;
  isIntervals: boolean;
  zoneColor: "red" | "blue" | "amber";
}

export const RUNNING_FILTER_PILLS: ReadonlyArray<{ id: RunningFilterId; label: string }> = [
  { id: "suave_z2", label: "Suave Z2" },
  { id: "progresivo", label: "Progresivo" },
  { id: "tempo", label: "Tempo" },
  { id: "vo2_max", label: "VO2 Max" },
  { id: "larga", label: "Larga" },
];

export const DEFAULT_RUNNING_WORKOUT: RunningCatalogItem = {
  id: "run-vo2-5x800",
  filter: "vo2_max",
  badge: "VO2 MAX · RUNNING",
  title: "Series 5×800 m",
  subtitle: "Cubre tu déficit anaeróbico de las últimas 4 semanas",
  durationMin: 42,
  distanceKm: "7,8 km",
  paceLabel: "3:55 /km",
  hrRangeLabel: "FC 172–180 lpm",
  loadDelta: 118,
  warmupLabel: "10 min suave Z2 · Abierto (botón vuelta)",
  mainBlockTitle: "Bloque principal · Repeticiones",
  repsCount: 5,
  repWorkLabel: "800 m · 3:55 /km",
  repRecoveryLabel: "2:00 min trote suave",
  cooldownLabel: "10 min trote Z1 · 5:30 /km",
  fuelPreLabel: "Pre 45 g",
  fuelIntraLabel: "Solo agua intra · 42m",
  isIntervals: true,
  zoneColor: "red",
};

export const RUNNING_CATALOG_ITEMS: readonly RunningCatalogItem[] = [
  DEFAULT_RUNNING_WORKOUT,
  {
    id: "run-z2-45",
    filter: "suave_z2",
    badge: "AERÓBICO SUAVE · Z2",
    title: "Rodaje aeróbico suave Z2",
    subtitle: "45 min · ~8,5 km · 5:15 /km · Carga +62",
    durationMin: 45,
    distanceKm: "8,5 km",
    paceLabel: "5:15 /km",
    hrRangeLabel: "FC 136–148 lpm",
    loadDelta: 62,
    warmupLabel: "8 min trote progresivo Z1–Z2",
    mainBlockTitle: "Bloque principal · Continuo Z2",
    repsCount: 1,
    repWorkLabel: "30 min · 5:15 /km",
    repRecoveryLabel: "Sin pausas · Cadencia fluida",
    cooldownLabel: "7 min trote Z1 · 5:45 /km",
    fuelPreLabel: "Pre 30 g",
    fuelIntraLabel: "Solo agua intra · 45m",
    isIntervals: false,
    zoneColor: "blue",
  },
  {
    id: "run-tempo-50",
    filter: "tempo",
    badge: "UMBRAL · RUNNING",
    title: "Tempo continuo en umbral",
    subtitle: "50 min · ~10,4 km · 4:25 /km · Carga +112",
    durationMin: 50,
    distanceKm: "10,4 km",
    paceLabel: "4:25 /km",
    hrRangeLabel: "FC 158–168 lpm",
    loadDelta: 112,
    warmupLabel: "12 min suave Z2 + 3 progresivos",
    mainBlockTitle: "Bloque principal · Umbral Z3–Z4",
    repsCount: 3,
    repWorkLabel: "8 min · 4:25 /km",
    repRecoveryLabel: "2:00 min trote Z2",
    cooldownLabel: "10 min trote Z1 · 5:35 /km",
    fuelPreLabel: "Pre 45 g",
    fuelIntraLabel: "Agua + electrolitos · 50m",
    isIntervals: true,
    zoneColor: "amber",
  },
  {
    id: "run-hills-8x45",
    filter: "progresivo",
    badge: "POTENCIA · RUNNING",
    title: "Cuestas cortas 8×45 s",
    subtitle: "38 min · Potencia neuromuscular · Carga +94",
    durationMin: 38,
    distanceKm: "6,4 km",
    paceLabel: "4:05 /km eq.",
    hrRangeLabel: "FC 164–176 lpm",
    loadDelta: 94,
    warmupLabel: "12 min suave Z2 en llano",
    mainBlockTitle: "Bloque principal · Cuestas",
    repsCount: 8,
    repWorkLabel: "45 s subida 5 %",
    repRecoveryLabel: "90 s bajada al trote",
    cooldownLabel: "8 min trote Z1 en llano",
    fuelPreLabel: "Pre 35 g",
    fuelIntraLabel: "Solo agua intra · 38m",
    isIntervals: true,
    zoneColor: "amber",
  },
  {
    id: "run-long-70",
    filter: "larga",
    badge: "TIRADA LARGA · Z2",
    title: "Tirada larga aeróbica",
    subtitle: "70 min · ~13,2 km · 5:18 /km · Carga +126",
    durationMin: 70,
    distanceKm: "13,2 km",
    paceLabel: "5:18 /km",
    hrRangeLabel: "FC 140–152 lpm",
    loadDelta: 126,
    warmupLabel: "10 min suave Z1–Z2",
    mainBlockTitle: "Bloque principal · Fondo Z2",
    repsCount: 1,
    repWorkLabel: "52 min · 5:18 /km",
    repRecoveryLabel: "1 gel cada 35 min",
    cooldownLabel: "8 min trote Z1 · 5:50 /km",
    fuelPreLabel: "Pre 60 g",
    fuelIntraLabel: "30 g CH/h + agua · 70m",
    isIntervals: false,
    zoneColor: "blue",
  },
];

export const DEFAULT_TEMPLATE_ROUTINE: GymRoutine = {
  id: "routine-runners-3d",
  name: "Fuerza para corredores (3d)",
  isCustom: false,
  muscleGroups: ["glutes", "hamstrings", "quads", "core", "calves"],
  durationMin: 40,
  totalSets: 14,
  exercises: [
    {
      id: "ex-run-hip-thrust",
      name: "Hip thrust con barra",
      muscleGroup: "glutes",
      equipment: "barbell",
      sets: 4,
      reps: "8–10",
      restSec: 90,
    },
    {
      id: "ex-run-rdl-single",
      name: "Peso muerto rumano unilateral",
      muscleGroup: "hamstrings",
      equipment: "dumbbell",
      sets: 3,
      reps: "10 por pierna",
      restSec: 75,
    },
    {
      id: "ex-run-stepup",
      name: "Subida a cajón con mancuernas",
      muscleGroup: "quads",
      equipment: "dumbbell",
      sets: 3,
      reps: "10 por pierna",
      restSec: 75,
    },
    {
      id: "ex-run-calf-soleus",
      name: "Elevación de sóleo sentado",
      muscleGroup: "calves",
      equipment: "machine",
      sets: 2,
      reps: "15",
      restSec: 60,
    },
    {
      id: "ex-run-deadbug",
      name: "Dead bug con control lumbar",
      muscleGroup: "core",
      equipment: "bodyweight",
      sets: 2,
      reps: "12 por lado",
      restSec: 45,
    },
  ],
};

export const TEMPLATE_GYM_ROUTINES: readonly GymRoutine[] = [DEFAULT_TEMPLATE_ROUTINE];

export interface RunSplitRow {
  km: number;
  pace: string;
  progressPct: number;
  hr: number;
}

export interface RunHistoryRecord {
  id: string;
  dateGroup: string;
  dateShort: string;
  categoryLabel: string;
  title: string;
  deviceLabel: string;
  summaryLine: string;
  distanceKm: string;
  durationLabel: string;
  avgPace: string;
  bestPace: string;
  avgHr: number;
  maxHr: number;
  caloriesKcal: number;
  elevationGainM: number;
  elevationLossM: number;
  avgCadence: number;
  maxCadence: number;
  avgPowerW: number;
  maxPowerW: number;
  loadDelta: number;
  splits: readonly RunSplitRow[];
  hrZones: ReadonlyArray<{ zone: string; label: string; pct: number; color: string }>;
}

export const DEFAULT_RUN_HISTORY: RunHistoryRecord = {
  id: "hist-run-retiro-umbral",
  dateGroup: "Jueves, 3 dic · Ayer",
  dateShort: "Jue, 3 dic · 07:45",
  categoryLabel: "Running · Umbral",
  title: "Rodaje Umbral · Retiro",
  deviceLabel: "Apple Watch",
  summaryLine: "10,42 km · 4:26 /km · 46:12 · FC 158",
  distanceKm: "10,42 km",
  durationLabel: "46:12",
  avgPace: "4:26 /km",
  bestPace: "4:14 /km",
  avgHr: 158,
  maxHr: 172,
  caloriesKcal: 684,
  elevationGainM: 94,
  elevationLossM: 91,
  avgCadence: 176,
  maxCadence: 183,
  avgPowerW: 296,
  maxPowerW: 334,
  loadDelta: 112,
  splits: [
    { km: 1, pace: "4:34", progressPct: 76, hr: 146 },
    { km: 2, pace: "4:29", progressPct: 81, hr: 153 },
    { km: 3, pace: "4:25", progressPct: 86, hr: 157 },
    { km: 4, pace: "4:22", progressPct: 90, hr: 160 },
    { km: 5, pace: "4:19", progressPct: 94, hr: 162 },
    { km: 6, pace: "4:21", progressPct: 91, hr: 163 },
    { km: 7, pace: "4:24", progressPct: 88, hr: 164 },
    { km: 8, pace: "4:20", progressPct: 92, hr: 166 },
    { km: 9, pace: "4:17", progressPct: 96, hr: 168 },
    { km: 10, pace: "4:14", progressPct: 100, hr: 171 },
    { km: 11, pace: "4:16", progressPct: 97, hr: 172 },
  ],
  hrZones: [
    { zone: "Z1", label: "Suave", pct: 6, color: "#9CA3AF" },
    { zone: "Z2", label: "Aeróbica", pct: 22, color: "#007AFF" },
    { zone: "Z3", label: "Tempo", pct: 44, color: "#24A148" },
    { zone: "Z4", label: "Umbral", pct: 24, color: "#E06500" },
    { zone: "Z5", label: "Máx", pct: 4, color: "#E0244D" },
  ],
};

export const RUN_HISTORY_RECORDS: readonly RunHistoryRecord[] = [
  DEFAULT_RUN_HISTORY,
  {
    id: "hist-run-base-z2",
    dateGroup: "Lunes, 30 nov",
    dateShort: "Lun, 30 nov · 08:05",
    categoryLabel: "Running · Base Z2",
    title: "Rodaje base Z2 · Retiro",
    deviceLabel: "Apple Watch",
    summaryLine: "8,20 km · 5:28 /km · 44:50 · FC 142",
    distanceKm: "8,20 km",
    durationLabel: "44:50",
    avgPace: "5:28 /km",
    bestPace: "5:14 /km",
    avgHr: 142,
    maxHr: 151,
    caloriesKcal: 512,
    elevationGainM: 68,
    elevationLossM: 66,
    avgCadence: 171,
    maxCadence: 176,
    avgPowerW: 254,
    maxPowerW: 278,
    loadDelta: 64,
    splits: [
      { km: 1, pace: "5:38", progressPct: 72, hr: 134 },
      { km: 2, pace: "5:31", progressPct: 79, hr: 139 },
      { km: 3, pace: "5:28", progressPct: 83, hr: 142 },
      { km: 4, pace: "5:24", progressPct: 88, hr: 144 },
      { km: 5, pace: "5:22", progressPct: 91, hr: 145 },
      { km: 6, pace: "5:26", progressPct: 86, hr: 146 },
      { km: 7, pace: "5:20", progressPct: 94, hr: 148 },
      { km: 8, pace: "5:14", progressPct: 98, hr: 150 },
    ],
    hrZones: [
      { zone: "Z1", label: "Suave", pct: 18, color: "#9CA3AF" },
      { zone: "Z2", label: "Aeróbica", pct: 74, color: "#007AFF" },
      { zone: "Z3", label: "Tempo", pct: 8, color: "#24A148" },
      { zone: "Z4", label: "Umbral", pct: 0, color: "#E06500" },
      { zone: "Z5", label: "Máx", pct: 0, color: "#E0244D" },
    ],
  },
  {
    id: "hist-run-tirada-larga",
    dateGroup: "Domingo, 29 nov",
    dateShort: "Dom, 29 nov · 09:00",
    categoryLabel: "Running · Tirada larga",
    title: "Tirada larga · Retiro",
    deviceLabel: "Apple Watch",
    summaryLine: "16,50 km · 4:44 /km · 1h 18m · +142 m",
    distanceKm: "16,50 km",
    durationLabel: "1:18:06",
    avgPace: "4:44 /km",
    bestPace: "4:28 /km",
    avgHr: 151,
    maxHr: 164,
    caloriesKcal: 1086,
    elevationGainM: 142,
    elevationLossM: 140,
    avgCadence: 174,
    maxCadence: 181,
    avgPowerW: 279,
    maxPowerW: 312,
    loadDelta: 142,
    splits: [
      { km: 1, pace: "4:58", progressPct: 70, hr: 138 },
      { km: 2, pace: "4:52", progressPct: 76, hr: 144 },
      { km: 3, pace: "4:48", progressPct: 82, hr: 147 },
      { km: 4, pace: "4:44", progressPct: 86, hr: 150 },
      { km: 5, pace: "4:40", progressPct: 91, hr: 153 },
      { km: 6, pace: "4:38", progressPct: 94, hr: 155 },
      { km: 7, pace: "4:35", progressPct: 96, hr: 157 },
      { km: 8, pace: "4:28", progressPct: 100, hr: 162 },
    ],
    hrZones: [
      { zone: "Z1", label: "Suave", pct: 8, color: "#9CA3AF" },
      { zone: "Z2", label: "Aeróbica", pct: 62, color: "#007AFF" },
      { zone: "Z3", label: "Tempo", pct: 26, color: "#24A148" },
      { zone: "Z4", label: "Umbral", pct: 4, color: "#E06500" },
      { zone: "Z5", label: "Máx", pct: 0, color: "#E0244D" },
    ],
  },
];

export interface GymHistoryRecord {
  id: string;
  dateGroup: string;
  dateRangeLabel: string;
  routineId: string;
  routineName: string;
  durationMin: number;
  volumeKg: number;
  volumeDeltaLabel: string;
  completedSets: number;
  warmupSetsExcluded: number;
  srpe: 6 | 7 | 8 | 9 | 10;
  prCount: number;
  prSummaryShort: string;
  muscleGroups: MuscleGroupTag[];
  stimulusHigh: string;
  stimulusMedium: string;
  prHighlights: ReadonlyArray<{
    exercise: string;
    detail: string;
    delta: string;
    badge: string;
  }>;
  executedExercises: ReadonlyArray<{
    name: string;
    setsLabel: string;
    bestSet: string;
  }>;
}

export const DEFAULT_GYM_HISTORY: GymHistoryRecord = {
  id: "hist-gym-upper-a",
  dateGroup: "Martes, 1 dic",
  dateRangeLabel: "Mar, 1 dic · 18:15 — 19:03",
  routineId: "routine-upper-a",
  routineName: "Tren Superior A",
  durationMin: 48,
  volumeKg: 6949,
  volumeDeltaLabel: "+4,1 % vs anterior",
  completedSets: 16,
  warmupSetsExcluded: 2,
  srpe: 7,
  prCount: 2,
  prSummaryShort: "Banca · Remo barra",
  muscleGroups: ["chest", "shoulders", "back", "arms", "core"],
  stimulusHigh: "Pecho (7), Tríceps (6,5), Hombros (6,5)",
  stimulusMedium: "Espalda alta (3) · Ligero: Bíceps (1,5)",
  prHighlights: [
    {
      exercise: "Press de banca con barra",
      detail: "82,5 kg × 8 · e1RM 104,5 kg",
      delta: "+3,1 %",
      badge: "PR Peso",
    },
    {
      exercise: "Remo con barra",
      detail: "72,5 kg × 10 · e1RM 96,7 kg",
      delta: "+3,6 %",
      badge: "PR 1RM",
    },
  ],
  executedExercises: [
    { name: "Press de banca con barra", setsLabel: "4 series", bestSet: "Mejor 82,5×8" },
    { name: "Press inclinado mancuernas", setsLabel: "3 series", bestSet: "Mejor 28×10" },
    { name: "Remo con barra", setsLabel: "3 series", bestSet: "Mejor 72,5×10" },
    { name: "Elevaciones laterales", setsLabel: "3 series", bestSet: "Mejor 12×14" },
    { name: "Extensión tríceps en polea", setsLabel: "3 series", bestSet: "Mejor 27,5×12" },
  ],
};

export const GYM_HISTORY_RECORDS: readonly GymHistoryRecord[] = [
  DEFAULT_GYM_HISTORY,
  {
    id: "hist-gym-lower-b",
    dateGroup: "Viernes, 27 nov",
    dateRangeLabel: "Vie, 27 nov · 18:00 — 18:52",
    routineId: "routine-lower-a",
    routineName: "Tren Inferior A",
    durationMin: 52,
    volumeKg: 9420,
    volumeDeltaLabel: "+2,8 % vs anterior",
    completedSets: 16,
    warmupSetsExcluded: 2,
    srpe: 8,
    prCount: 1,
    prSummaryShort: "Sentadilla trasera",
    muscleGroups: ["quads", "hamstrings", "glutes", "calves", "core"],
    stimulusHigh: "Cuádriceps (8), Glúteos (7), Isquios (6,5)",
    stimulusMedium: "Gemelos (4) · Ligero: Core (2)",
    prHighlights: [
      {
        exercise: "Sentadilla trasera controlada",
        detail: "105 kg × 6 · e1RM 126,0 kg",
        delta: "+2,4 %",
        badge: "PR Peso",
      },
    ],
    executedExercises: [
      { name: "Sentadilla trasera controlada", setsLabel: "4 series", bestSet: "Mejor 105×6" },
      { name: "Peso muerto rumano", setsLabel: "4 series", bestSet: "Mejor 95×8" },
      { name: "Zancada búlgara", setsLabel: "4 series", bestSet: "Mejor 24×10" },
      { name: "Elevación de gemelos de pie", setsLabel: "4 series", bestSet: "Mejor 70×14" },
    ],
  },
];

export const EQUIPMENT_LABELS: Record<EquipmentTag, string> = {
  barbell: "Barra",
  dumbbell: "Mancuernas",
  cable: "Polea",
  machine: "Máquina",
  bodyweight: "Peso corporal",
  kettlebell: "Pesa rusa",
};

export const SRPE_LABELS: Record<6 | 7 | 8 | 9 | 10, string> = {
  6: "Moderado",
  7: "Exigente",
  8: "Muy exigente",
  9: "Casi al límite",
  10: "Máximo",
};

export const EXERCISE_PRESET_CUES: readonly string[] = [
  "Pausa de 1 s en el pecho · Agarre a anchura media",
  "Escápulas retraídas · Bajada controlada en 2 s",
  "Respiración abdominal firme · Sin rebote en el punto bajo",
];
