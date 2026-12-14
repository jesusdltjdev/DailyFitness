import type {
  BlockZone as ApiBlockZone,
  RunSegment as ApiRunSegment,
  WorkoutBlock as ApiWorkoutBlock,
} from "../../api/client";
import type { CoachPrescription, DayPlanItem, GymRoutine } from "../types";
import {
  DEFAULT_RUNNING_WORKOUT,
  RUNNING_CATALOG_ITEMS,
  type RunningCatalogItem,
} from "./entrenoData";

export type WorkoutZone = "Z1" | "Z2" | "Z3" | "Z4" | "Z5" | "strength";

export type WorkoutSegmentKind = "warmup" | "main" | "work" | "recovery" | "cooldown" | "strength";

export interface RawWorkoutSegment {
  id: string;
  kind: WorkoutSegmentKind;
  label: string;
  shortLabel: string;
  durationMin: number;
  distanceM?: number;
  zone: WorkoutZone;
  intervalIndex?: number;
}

export interface WorkoutSegment extends RawWorkoutSegment {
  /** Proportional width percentage across the workout; sums to exactly 100.00 across all segments. */
  widthPct: number;
  /** Visual height percentage representing relative zone intensity (40%–100%). */
  heightPct: number;
}

export interface ResolvedRunPrescription {
  id: string;
  sessionKind: "easy_run" | "intervals" | "long_run";
  badge: string;
  title: string;
  subtitle: string;
  durationMin: number;
  distanceKm: string;
  paceLabel: string;
  hrRangeLabel: string;
  rpeLabel: string;
  loadDelta: number;
  warmupMin: number;
  warmupZone: WorkoutZone;
  warmupLabel: string;
  mainBlockTitle: string;
  isIntervals: boolean;
  repsCount: number;
  repWorkMin: number;
  repWorkDistanceM?: number;
  repWorkLabel: string;
  repRecoveryMin: number;
  repRecoveryZone: WorkoutZone;
  repRecoveryLabel: string;
  mainZone: WorkoutZone;
  finishMin?: number;
  finishZone?: WorkoutZone;
  cooldownMin: number;
  cooldownZone: WorkoutZone;
  cooldownLabel: string;
  fuelPreLabel: string;
  fuelIntraLabel: string;
  isVetoOverride: boolean;
  storedPlanTitle: string;
  segments: WorkoutSegment[];
  breakdownSummary: string;
  metricsLine: string;
  aiLine: string;
}

const ZONE_HEIGHT_PCT: Record<WorkoutZone, number> = {
  Z1: 42,
  Z2: 58,
  Z3: 74,
  Z4: 88,
  Z5: 100,
  strength: 76,
};

const ZONE_LABELS_ES: Record<WorkoutZone, string> = {
  Z1: "Suave Z1",
  Z2: "Aeróbico Z2",
  Z3: "Tempo Z3",
  Z4: "Umbral Z4",
  Z5: "Máximo Z5",
  strength: "Fuerza",
};

const RUNNING_AI_LINE = "Ajuste con IA · Orientación deportiva, no consejo médico.";

function formatMinutesEs(minutes: number): string {
  if (minutes < 1) {
    return `${Math.round(minutes * 60)} s`;
  }
  const rounded = Math.round(minutes * 10) / 10;
  if (Number.isInteger(rounded)) {
    return `${rounded} min`;
  }
  return `${rounded.toFixed(1).replace(".", ",")} min`;
}

function formatKmEs(km: number): string {
  return `${km.toFixed(1).replace(".", ",")} km`;
}

function mapApiZone(
  zone: ApiBlockZone | null | undefined,
  fallback: WorkoutZone = "Z2",
): WorkoutZone {
  if (zone === "Z1" || zone === "Z2" || zone === "Z3" || zone === "Z4" || zone === "Z5") {
    return zone;
  }
  return fallback;
}

/**
 * Normalizes raw segments into proportional width percentages summing to exactly 100.00%
 * using the largest-remainder method in basis points (10_000 = 100.00%).
 */
export function normalizeSegmentWidths(
  rawSegments: readonly RawWorkoutSegment[],
): WorkoutSegment[] {
  const valid = rawSegments.filter((seg) => {
    const weight = seg.durationMin > 0 ? seg.durationMin : (seg.distanceM ?? 0) / 200;
    return weight > 0;
  });

  if (valid.length === 0) {
    return [];
  }

  const weights = valid.map((seg) =>
    seg.durationMin > 0 ? seg.durationMin : (seg.distanceM ?? 200) / 200,
  );
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);

  const TOTAL_BP = 10_000;
  const exactBp = weights.map((weight) => (weight / totalWeight) * TOTAL_BP);
  const floors = exactBp.map((bp) => Math.floor(bp));
  let remainderBp = TOTAL_BP - floors.reduce((sum, bp) => sum + bp, 0);

  const rankedIndices = exactBp
    .map((bp, index) => ({ index, frac: bp - (floors[index] ?? 0) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);

  for (let i = 0; i < rankedIndices.length && remainderBp > 0; i += 1) {
    const target = rankedIndices[i];
    if (!target) continue;
    floors[target.index] = (floors[target.index] ?? 0) + 1;
    remainderBp -= 1;
  }

  return valid.map((seg, index) => ({
    ...seg,
    widthPct: (floors[index] ?? 0) / 100,
    heightPct: ZONE_HEIGHT_PCT[seg.zone],
  }));
}

/**
 * Builds proportional segments from an explicit prescription structure
 * (used by both EntrenoTab and RunningPreSessionDetail so the bar matches the detail 1:1).
 */
export function buildSegmentsFromRunConfig(config: {
  warmupEnabled?: boolean;
  warmupMin: number;
  warmupZone: WorkoutZone;
  isIntervals: boolean;
  repsCount: number;
  repWorkMin: number;
  repWorkDistanceM?: number;
  repRecoveryMin: number;
  repRecoveryZone: WorkoutZone;
  mainZone: WorkoutZone;
  finishMin?: number;
  finishZone?: WorkoutZone;
  cooldownEnabled?: boolean;
  cooldownMin: number;
  cooldownZone: WorkoutZone;
}): WorkoutSegment[] {
  const raw: RawWorkoutSegment[] = [];
  const warmupEnabled = config.warmupEnabled ?? true;
  const cooldownEnabled = config.cooldownEnabled ?? true;

  if (warmupEnabled && config.warmupMin > 0) {
    raw.push({
      id: "warmup",
      kind: "warmup",
      label: `Calentamiento · ${formatMinutesEs(config.warmupMin)} ${config.warmupZone}`,
      shortLabel: `Cal. ${formatMinutesEs(config.warmupMin)}`,
      durationMin: config.warmupMin,
      zone: config.warmupZone,
    });
  }

  if (config.isIntervals && config.repsCount > 1) {
    for (let rep = 1; rep <= config.repsCount; rep += 1) {
      const workLabel = config.repWorkDistanceM
        ? `${config.repWorkDistanceM} m`
        : formatMinutesEs(config.repWorkMin);
      raw.push({
        id: `work-${rep}`,
        kind: "work",
        label: `Serie ${rep}/${config.repsCount} · ${workLabel} ${config.mainZone}`,
        shortLabel: `${workLabel} ${config.mainZone}`,
        durationMin: config.repWorkMin,
        distanceM: config.repWorkDistanceM,
        zone: config.mainZone,
        intervalIndex: rep,
      });

      if (rep < config.repsCount && config.repRecoveryMin > 0) {
        raw.push({
          id: `recovery-${rep}`,
          kind: "recovery",
          label: `Recuperación ${rep} · ${formatMinutesEs(config.repRecoveryMin)} ${config.repRecoveryZone}`,
          shortLabel: `Rec. ${formatMinutesEs(config.repRecoveryMin)}`,
          durationMin: config.repRecoveryMin,
          zone: config.repRecoveryZone,
        });
      }
    }
  } else {
    raw.push({
      id: "main",
      kind: "main",
      label: `Bloque principal · ${formatMinutesEs(config.repWorkMin)} ${config.mainZone}`,
      shortLabel: `${formatMinutesEs(config.repWorkMin)} ${config.mainZone}`,
      durationMin: config.repWorkMin,
      distanceM: config.repWorkDistanceM,
      zone: config.mainZone,
    });

    if (config.finishMin && config.finishMin > 0 && config.finishZone) {
      raw.push({
        id: "main-finish",
        kind: "main",
        label: `Tramo progresivo · ${formatMinutesEs(config.finishMin)} ${config.finishZone}`,
        shortLabel: `${formatMinutesEs(config.finishMin)} ${config.finishZone}`,
        durationMin: config.finishMin,
        zone: config.finishZone,
      });
    }
  }

  if (cooldownEnabled && config.cooldownMin > 0) {
    raw.push({
      id: "cooldown",
      kind: "cooldown",
      label: `Vuelta a la calma · ${formatMinutesEs(config.cooldownMin)} ${config.cooldownZone}`,
      shortLabel: `Calma ${formatMinutesEs(config.cooldownMin)}`,
      durationMin: config.cooldownMin,
      zone: config.cooldownZone,
    });
  }

  return normalizeSegmentWidths(raw);
}

/**
 * Builds proportional segments directly from API RunSegment[] (from DailyPrescription.training_session).
 */
export function buildSegmentsFromApiRunSegments(
  runSegments: readonly ApiRunSegment[],
): WorkoutSegment[] {
  const raw: RawWorkoutSegment[] = [];
  let intervalCounter = 0;

  runSegments.forEach((segment, segIdx) => {
    const repeats = Math.max(1, segment.repeat_count);
    for (let r = 0; r < repeats; r += 1) {
      segment.steps.forEach((step, stepIdx) => {
        const durationMin =
          step.duration_s && step.duration_s > 0
            ? step.duration_s / 60
            : step.distance_m && step.distance_m > 0
              ? (step.distance_m / 1000) * 4.5
              : 0;
        if (durationMin <= 0) return;

        const zone = mapApiZone(step.zone, "Z2");
        const kind: WorkoutSegmentKind =
          step.step_type === "warmup"
            ? "warmup"
            : step.step_type === "cooldown"
              ? "cooldown"
              : step.step_type === "recovery"
                ? "recovery"
                : step.step_type === "work"
                  ? "work"
                  : "main";
        if (kind === "work") {
          intervalCounter += 1;
        }
        raw.push({
          id: `api-seg-${segIdx}-r${r}-s${stepIdx}`,
          kind,
          label: `${ZONE_LABELS_ES[zone]} · ${formatMinutesEs(durationMin)}`,
          shortLabel: `${formatMinutesEs(durationMin)} ${zone}`,
          durationMin,
          distanceM: step.distance_m ?? undefined,
          zone,
          intervalIndex: kind === "work" ? intervalCounter : undefined,
        });
      });
    }
  });

  return normalizeSegmentWidths(raw);
}

/**
 * Builds proportional segments from API WorkoutBlock[] (supports running + hybrid strength blocks).
 */
export function buildSegmentsFromApiWorkoutBlocks(
  blocks: readonly ApiWorkoutBlock[],
): WorkoutSegment[] {
  const raw: RawWorkoutSegment[] = blocks
    .filter((block) => block.duration_min > 0)
    .map((block, index) => {
      const zone: WorkoutZone =
        block.discipline === "strength" || block.block_type === "strength"
          ? "strength"
          : block.block_type === "warmup" ||
              block.block_type === "cooldown" ||
              block.block_type === "mobility"
            ? mapApiZone(block.zone, "Z1")
            : mapApiZone(block.zone, "Z2");
      const kind: WorkoutSegmentKind =
        block.block_type === "warmup"
          ? "warmup"
          : block.block_type === "cooldown"
            ? "cooldown"
            : block.block_type === "strength"
              ? "strength"
              : "main";
      const labelPrefix =
        kind === "warmup"
          ? "Calentamiento"
          : kind === "cooldown"
            ? "Vuelta a la calma"
            : kind === "strength"
              ? "Fuerza"
              : "Bloque principal";

      return {
        id: `api-block-${index}-${block.block_type}`,
        kind,
        label: `${labelPrefix} · ${formatMinutesEs(block.duration_min)} ${zone === "strength" ? "Fuerza" : zone}`,
        shortLabel: `${formatMinutesEs(block.duration_min)} ${zone === "strength" ? "Fuerza" : zone}`,
        durationMin: block.duration_min,
        zone,
      };
    });

  return normalizeSegmentWidths(raw);
}

/**
 * Builds proportional structure segments for a GymRoutine (warm-up + exercise blocks + cool-down).
 */
export function buildGymRoutineSegments(routine: GymRoutine): WorkoutSegment[] {
  const totalMin = Math.max(20, routine.durationMin);
  const warmupMin = Math.min(6, Math.max(4, Math.round(totalMin * 0.12)));
  const cooldownMin = Math.min(5, Math.max(3, Math.round(totalMin * 0.08)));
  const workBudgetMin = Math.max(10, totalMin - warmupMin - cooldownMin);

  const raw: RawWorkoutSegment[] = [
    {
      id: "gym-warmup",
      kind: "warmup",
      label: `Activación · ${warmupMin} min Z1`,
      shortLabel: `Act. ${warmupMin} min`,
      durationMin: warmupMin,
      zone: "Z1",
    },
  ];

  const exerciseWeights = routine.exercises.map((exercise) => {
    const perSetMin = 0.75 + exercise.restSec / 60;
    return Math.max(1, exercise.sets * perSetMin);
  });
  const totalExerciseWeight = exerciseWeights.reduce((sum, w) => sum + w, 0);

  if (routine.exercises.length > 0 && totalExerciseWeight > 0) {
    routine.exercises.forEach((exercise, index) => {
      const share = (exerciseWeights[index] ?? 1) / totalExerciseWeight;
      const durationMin = Math.max(2, Math.round(workBudgetMin * share * 10) / 10);
      raw.push({
        id: `gym-ex-${exercise.id}`,
        kind: "strength",
        label: `${exercise.name} · ${exercise.sets}×${exercise.reps}`,
        shortLabel: `${exercise.sets} ser.`,
        durationMin,
        zone: "strength",
      });
    });
  } else {
    raw.push({
      id: "gym-main",
      kind: "strength",
      label: `Bloque de fuerza · ${workBudgetMin} min`,
      shortLabel: `${workBudgetMin} min`,
      durationMin: workBudgetMin,
      zone: "strength",
    });
  }

  raw.push({
    id: "gym-cooldown",
    kind: "cooldown",
    label: `Movilidad final · ${cooldownMin} min Z1`,
    shortLabel: `Mov. ${cooldownMin} min`,
    durationMin: cooldownMin,
    zone: "Z1",
  });

  return normalizeSegmentWidths(raw);
}

/**
 * Builds combined proportional segments for a hybrid day (running session + strength routine).
 */
export function buildHybridSessionSegments(
  runPrescription: ResolvedRunPrescription,
  routine: GymRoutine,
): WorkoutSegment[] {
  const raw: RawWorkoutSegment[] = [
    ...runPrescription.segments.map((seg) => ({
      id: `hybrid-run-${seg.id}`,
      kind: seg.kind,
      label: seg.label,
      shortLabel: seg.shortLabel,
      durationMin: seg.durationMin,
      distanceM: seg.distanceM,
      zone: seg.zone,
      intervalIndex: seg.intervalIndex,
    })),
    {
      id: `hybrid-gym-${routine.id}`,
      kind: "strength",
      label: `Fuerza · ${routine.name} (${routine.durationMin} min)`,
      shortLabel: `Fuerza ${routine.durationMin} min`,
      durationMin: routine.durationMin,
      zone: "strength",
    },
  ];
  return normalizeSegmentWidths(raw);
}

function formatBreakdownSummary(config: {
  warmupEnabled?: boolean;
  warmupMin: number;
  warmupZone: WorkoutZone;
  isIntervals: boolean;
  repsCount: number;
  repWorkMin: number;
  repWorkDistanceM?: number;
  repRecoveryMin: number;
  mainZone: WorkoutZone;
  finishMin?: number;
  finishZone?: WorkoutZone;
  cooldownEnabled?: boolean;
  cooldownMin: number;
  cooldownZone: WorkoutZone;
}): string {
  const parts: string[] = [];
  if ((config.warmupEnabled ?? true) && config.warmupMin > 0) {
    parts.push(`Cal. ${formatMinutesEs(config.warmupMin)} ${config.warmupZone}`);
  }
  if (config.isIntervals && config.repsCount > 1) {
    const workPart = config.repWorkDistanceM
      ? `${config.repsCount}×${config.repWorkDistanceM} m`
      : `${config.repsCount}×${formatMinutesEs(config.repWorkMin)}`;
    const recPart =
      config.repRecoveryMin > 0 ? ` (rec. ${formatMinutesEs(config.repRecoveryMin)})` : "";
    parts.push(`${workPart} ${config.mainZone}${recPart}`);
  } else if (config.finishMin && config.finishMin > 0 && config.finishZone) {
    parts.push(
      `${formatMinutesEs(config.repWorkMin)} ${config.mainZone} + ${formatMinutesEs(config.finishMin)} ${config.finishZone}`,
    );
  } else {
    parts.push(`${formatMinutesEs(config.repWorkMin)} ${config.mainZone}`);
  }
  if ((config.cooldownEnabled ?? true) && config.cooldownMin > 0) {
    parts.push(`Calma ${formatMinutesEs(config.cooldownMin)} ${config.cooldownZone}`);
  }
  return parts.join(" · ");
}

function buildCatalogPrescription(
  item: RunningCatalogItem,
  storedPlanTitle: string,
): ResolvedRunPrescription {
  if (item.id === "run-vo2-5x800") {
    const warmupMin = 10;
    const repsCount = item.repsCount;
    const repWorkMin = 3.2; // 800 m @ ~3:55–4:00/km
    const repRecoveryMin = 2;
    const cooldownMin = 8;
    const config = {
      warmupMin,
      warmupZone: "Z2" as const,
      isIntervals: true,
      repsCount,
      repWorkMin,
      repWorkDistanceM: 800,
      repRecoveryMin,
      repRecoveryZone: "Z1" as const,
      mainZone: "Z5" as const,
      cooldownMin,
      cooldownZone: "Z1" as const,
    };
    return {
      id: item.id,
      sessionKind: "intervals",
      badge: item.badge,
      title: item.title,
      subtitle: item.subtitle,
      durationMin: item.durationMin,
      distanceKm: item.distanceKm,
      paceLabel: item.paceLabel,
      hrRangeLabel: item.hrRangeLabel,
      rpeLabel: "RPE 8–9 · Exigente",
      loadDelta: item.loadDelta,
      warmupMin,
      warmupZone: "Z2",
      warmupLabel: item.warmupLabel,
      mainBlockTitle: item.mainBlockTitle,
      isIntervals: true,
      repsCount,
      repWorkMin,
      repWorkDistanceM: 800,
      repWorkLabel: item.repWorkLabel,
      repRecoveryMin,
      repRecoveryZone: "Z1",
      repRecoveryLabel: item.repRecoveryLabel,
      mainZone: "Z5",
      cooldownMin,
      cooldownZone: "Z1",
      cooldownLabel: item.cooldownLabel,
      fuelPreLabel: item.fuelPreLabel,
      fuelIntraLabel: item.fuelIntraLabel,
      isVetoOverride: false,
      storedPlanTitle,
      segments: buildSegmentsFromRunConfig(config),
      breakdownSummary: formatBreakdownSummary(config),
      metricsLine: `${item.durationMin} min · ${item.distanceKm} · Carga +${item.loadDelta} · ${ZONE_LABELS_ES.Z5}`,
      aiLine: RUNNING_AI_LINE,
    };
  }

  if (item.id === "run-tempo-50") {
    const config = {
      warmupMin: 12,
      warmupZone: "Z2" as const,
      isIntervals: true,
      repsCount: 3,
      repWorkMin: 8,
      repRecoveryMin: 2,
      repRecoveryZone: "Z2" as const,
      mainZone: "Z4" as const,
      cooldownMin: 10,
      cooldownZone: "Z1" as const,
    };
    return {
      id: item.id,
      sessionKind: "intervals",
      badge: item.badge,
      title: item.title,
      subtitle: item.subtitle,
      durationMin: item.durationMin,
      distanceKm: item.distanceKm,
      paceLabel: item.paceLabel,
      hrRangeLabel: item.hrRangeLabel,
      rpeLabel: "RPE 7–8 · Umbral",
      loadDelta: item.loadDelta,
      warmupMin: 12,
      warmupZone: "Z2",
      warmupLabel: item.warmupLabel,
      mainBlockTitle: item.mainBlockTitle,
      isIntervals: true,
      repsCount: 3,
      repWorkMin: 8,
      repRecoveryMin: 2,
      repRecoveryZone: "Z2",
      repRecoveryLabel: item.repRecoveryLabel,
      repWorkLabel: item.repWorkLabel,
      mainZone: "Z4",
      cooldownMin: 10,
      cooldownZone: "Z1",
      cooldownLabel: item.cooldownLabel,
      fuelPreLabel: item.fuelPreLabel,
      fuelIntraLabel: item.fuelIntraLabel,
      isVetoOverride: false,
      storedPlanTitle,
      segments: buildSegmentsFromRunConfig(config),
      breakdownSummary: formatBreakdownSummary(config),
      metricsLine: `${item.durationMin} min · ${item.distanceKm} · Carga +${item.loadDelta} · ${ZONE_LABELS_ES.Z4}`,
      aiLine: RUNNING_AI_LINE,
    };
  }

  if (item.id === "run-hills-8x45") {
    const config = {
      warmupMin: 12,
      warmupZone: "Z2" as const,
      isIntervals: true,
      repsCount: 8,
      repWorkMin: 0.75,
      repRecoveryMin: 1.5,
      repRecoveryZone: "Z1" as const,
      mainZone: "Z4" as const,
      cooldownMin: 8,
      cooldownZone: "Z1" as const,
    };
    return {
      id: item.id,
      sessionKind: "intervals",
      badge: item.badge,
      title: item.title,
      subtitle: item.subtitle,
      durationMin: item.durationMin,
      distanceKm: item.distanceKm,
      paceLabel: item.paceLabel,
      hrRangeLabel: item.hrRangeLabel,
      rpeLabel: "RPE 8 · Potencia",
      loadDelta: item.loadDelta,
      warmupMin: 12,
      warmupZone: "Z2",
      warmupLabel: item.warmupLabel,
      mainBlockTitle: item.mainBlockTitle,
      isIntervals: true,
      repsCount: 8,
      repWorkMin: 0.75,
      repRecoveryMin: 1.5,
      repRecoveryZone: "Z1",
      repRecoveryLabel: item.repRecoveryLabel,
      repWorkLabel: item.repWorkLabel,
      mainZone: "Z4",
      cooldownMin: 8,
      cooldownZone: "Z1",
      cooldownLabel: item.cooldownLabel,
      fuelPreLabel: item.fuelPreLabel,
      fuelIntraLabel: item.fuelIntraLabel,
      isVetoOverride: false,
      storedPlanTitle,
      segments: buildSegmentsFromRunConfig(config),
      breakdownSummary: formatBreakdownSummary(config),
      metricsLine: `${item.durationMin} min · ${item.distanceKm} · Carga +${item.loadDelta} · ${ZONE_LABELS_ES.Z4}`,
      aiLine: RUNNING_AI_LINE,
    };
  }

  if (item.id === "run-long-70") {
    const config = {
      warmupMin: 10,
      warmupZone: "Z1" as const,
      isIntervals: false,
      repsCount: 1,
      repWorkMin: 52,
      repRecoveryMin: 0,
      repRecoveryZone: "Z1" as const,
      mainZone: "Z2" as const,
      cooldownMin: 8,
      cooldownZone: "Z1" as const,
    };
    return {
      id: item.id,
      sessionKind: "long_run",
      badge: item.badge,
      title: item.title,
      subtitle: item.subtitle,
      durationMin: item.durationMin,
      distanceKm: item.distanceKm,
      paceLabel: item.paceLabel,
      hrRangeLabel: item.hrRangeLabel,
      rpeLabel: "RPE 5–6 · Fondo constante",
      loadDelta: item.loadDelta,
      warmupMin: 10,
      warmupZone: "Z1",
      warmupLabel: item.warmupLabel,
      mainBlockTitle: item.mainBlockTitle,
      isIntervals: false,
      repsCount: 1,
      repWorkMin: 52,
      repRecoveryMin: 0,
      repRecoveryZone: "Z1",
      repRecoveryLabel: item.repRecoveryLabel,
      repWorkLabel: item.repWorkLabel,
      mainZone: "Z2",
      cooldownMin: 8,
      cooldownZone: "Z1",
      cooldownLabel: item.cooldownLabel,
      fuelPreLabel: item.fuelPreLabel,
      fuelIntraLabel: item.fuelIntraLabel,
      isVetoOverride: false,
      storedPlanTitle,
      segments: buildSegmentsFromRunConfig(config),
      breakdownSummary: formatBreakdownSummary(config),
      metricsLine: `${item.durationMin} min · ${item.distanceKm} · Carga +${item.loadDelta} · ${ZONE_LABELS_ES.Z2}`,
      aiLine: RUNNING_AI_LINE,
    };
  }

  // Easy run catalog default (run-z2-45)
  const config = {
    warmupMin: 8,
    warmupZone: "Z1" as const,
    isIntervals: false,
    repsCount: 1,
    repWorkMin: 30,
    repRecoveryMin: 0,
    repRecoveryZone: "Z1" as const,
    mainZone: "Z2" as const,
    cooldownMin: 7,
    cooldownZone: "Z1" as const,
  };
  return {
    id: item.id,
    sessionKind: "easy_run",
    badge: item.badge,
    title: item.title,
    subtitle: item.subtitle,
    durationMin: item.durationMin,
    distanceKm: item.distanceKm,
    paceLabel: item.paceLabel,
    hrRangeLabel: item.hrRangeLabel,
    rpeLabel: "RPE 4–5 · Suave aeróbico",
    loadDelta: item.loadDelta,
    warmupMin: 8,
    warmupZone: "Z1",
    warmupLabel: item.warmupLabel,
    mainBlockTitle: item.mainBlockTitle,
    isIntervals: false,
    repsCount: 1,
    repWorkMin: 30,
    repRecoveryMin: 0,
    repRecoveryZone: "Z1",
    repRecoveryLabel: item.repRecoveryLabel,
    repWorkLabel: item.repWorkLabel,
    mainZone: "Z2",
    cooldownMin: 7,
    cooldownZone: "Z1",
    cooldownLabel: item.cooldownLabel,
    fuelPreLabel: item.fuelPreLabel,
    fuelIntraLabel: item.fuelIntraLabel,
    isVetoOverride: false,
    storedPlanTitle,
    segments: buildSegmentsFromRunConfig(config),
    breakdownSummary: formatBreakdownSummary(config),
    metricsLine: `${item.durationMin} min · ${item.distanceKm} · Carga +${item.loadDelta} · ${ZONE_LABELS_ES.Z2}`,
    aiLine: RUNNING_AI_LINE,
  };
}

function extractRunDurationMinutes(
  day: DayPlanItem,
  prescription?: CoachPrescription | null,
): number {
  const titleMatch = /(\d+)\s*min/i.exec(day.title);
  if (titleMatch?.[1]) {
    const parsed = Number(titleMatch[1]);
    if (parsed > 0) return parsed;
  }
  if (prescription && prescription.durationMin > 0 && day.status === "today") {
    return prescription.durationMin;
  }
  if (day.sessionType === "hybrid") {
    return Math.max(25, Math.min(60, Math.round(day.durationMin * 0.45)));
  }
  return day.durationMin > 0 ? day.durationMin : 35;
}

/**
 * Single source of truth resolving a DayPlanItem (or catalog preview ID) into a concrete
 * structured running prescription with proportional segments summing to 100%.
 */
export function resolveRunPrescription(options: {
  day?: DayPlanItem | null;
  selectedPreviewId?: string | null;
  hasSafetyVeto?: boolean;
  storedPlanTitle?: string;
  prescription?: CoachPrescription | null;
}): ResolvedRunPrescription {
  const {
    day,
    selectedPreviewId = null,
    hasSafetyVeto = false,
    storedPlanTitle = "Series 5×800 m",
    prescription = null,
  } = options;

  if (selectedPreviewId && !selectedPreviewId.startsWith("day:")) {
    const found = RUNNING_CATALOG_ITEMS.find((item) => item.id === selectedPreviewId);
    if (found) {
      return buildCatalogPrescription(found, storedPlanTitle);
    }
  }

  // Safety veto override (e.g. Sofía: Rodaje suave Z2 · 30 min, stored plan untouched)
  if (hasSafetyVeto) {
    const totalMin = day ? extractRunDurationMinutes(day) : 30;
    const warmupMin = Math.max(5, Math.round(totalMin * 0.17));
    const cooldownMin = Math.max(5, Math.round(totalMin * 0.17));
    const mainMin = Math.max(10, totalMin - warmupMin - cooldownMin);
    const config = {
      warmupMin,
      warmupZone: "Z1" as const,
      isIntervals: false,
      repsCount: 1,
      repWorkMin: mainMin,
      repRecoveryMin: 0,
      repRecoveryZone: "Z1" as const,
      mainZone: "Z2" as const,
      cooldownMin,
      cooldownZone: "Z1" as const,
    };
    const estKm = formatKmEs(Math.max(4, totalMin * 0.173));
    return {
      id: "today-veto-z2",
      sessionKind: "easy_run",
      badge: "AJUSTADO POR SEGURIDAD · Z2",
      title: day?.title || `Rodaje suave Z2 · ${totalMin} min`,
      subtitle: "Límite aeróbico Z2 activo por fatiga crítica",
      durationMin: totalMin,
      distanceKm: estKm,
      paceLabel: "5:25 /km",
      hrRangeLabel: "FC 134–146 lpm",
      rpeLabel: "RPE 4–5 · Suave controlado",
      loadDelta: Math.round(totalMin * 1.6),
      warmupMin,
      warmupZone: "Z1",
      warmupLabel: `${warmupMin} min trote muy suave Z1 · Abierto (botón vuelta)`,
      mainBlockTitle: "Bloque principal · Aeróbico suave Z2",
      isIntervals: false,
      repsCount: 1,
      repWorkMin: mainMin,
      repWorkLabel: `${mainMin} min · 5:25 /km`,
      repRecoveryMin: 0,
      repRecoveryZone: "Z1",
      repRecoveryLabel: "Sin series rápidas · Tope Z2",
      mainZone: "Z2",
      cooldownMin,
      cooldownZone: "Z1",
      cooldownLabel: `${cooldownMin} min caminar + soltura Z1`,
      fuelPreLabel: "Pre 25 g",
      fuelIntraLabel: `Agua + electrolitos · ${totalMin}m`,
      isVetoOverride: true,
      storedPlanTitle,
      segments: buildSegmentsFromRunConfig(config),
      breakdownSummary: formatBreakdownSummary(config),
      metricsLine: `${totalMin} min · ${estKm} · Carga +${Math.round(totalMin * 1.6)} · Límite Z2`,
      aiLine: RUNNING_AI_LINE,
    };
  }

  if (!day) {
    return buildCatalogPrescription(DEFAULT_RUNNING_WORKOUT, storedPlanTitle);
  }

  const combinedText = `${day.title} ${day.subtitle}`.toLowerCase();
  const totalMin = extractRunDurationMinutes(day, prescription);

  // 1. Intervals / quality / tempo sessions
  const repMinMatch = /(\d+)\s*[×x]\s*(\d+)\s*min/i.exec(combinedText);
  const repMeterMatch = /(\d+)\s*[×x]\s*(\d[\d.]*)\s*m\b/i.exec(combinedText);
  const isQualityKeyword = /series|cambios de ritmo|interval|calidad|umbral|tempo|cuestas/i.test(
    combinedText,
  );

  if (repMinMatch || repMeterMatch || isQualityKeyword) {
    const mainZone: WorkoutZone =
      combinedText.includes("z5") || combinedText.includes("800 m")
        ? "Z5"
        : combinedText.includes("z4") ||
            combinedText.includes("1.000") ||
            combinedText.includes("1000")
          ? "Z4"
          : "Z3";

    if (repMinMatch?.[1] && repMinMatch[2]) {
      const repsCount = Math.max(2, Math.min(10, Number(repMinMatch[1])));
      const repWorkMin = Math.max(1, Number(repMinMatch[2]));
      const repRecoveryMin = 2;
      const workAndRecMin = repsCount * repWorkMin + (repsCount - 1) * repRecoveryMin;
      const remaining = Math.max(10, totalMin - workAndRecMin);
      const warmupMin = Math.ceil(remaining / 2);
      const cooldownMin = Math.max(4, remaining - warmupMin);
      const actualTotal = warmupMin + workAndRecMin + cooldownMin;
      const config = {
        warmupMin,
        warmupZone: "Z2" as const,
        isIntervals: true,
        repsCount,
        repWorkMin,
        repRecoveryMin,
        repRecoveryZone: "Z1" as const,
        mainZone,
        cooldownMin,
        cooldownZone: "Z1" as const,
      };
      const estKm = formatKmEs(actualTotal * 0.205);
      const loadDelta = Math.round(actualTotal * 2.1);

      return {
        id: `day-${day.dayKey}-intervals`,
        sessionKind: "intervals",
        badge: `INTERVALOS · ${mainZone}`,
        title: day.title,
        subtitle: day.subtitle,
        durationMin: actualTotal,
        distanceKm: estKm,
        paceLabel: mainZone === "Z3" ? "4:35 /km" : "4:20 /km",
        hrRangeLabel: mainZone === "Z3" ? "FC 154–166 lpm" : "FC 164–174 lpm",
        rpeLabel: "RPE 7–8 · Exigente",
        loadDelta,
        warmupMin,
        warmupZone: "Z2",
        warmupLabel: `${warmupMin} min trote progresivo Z2`,
        mainBlockTitle: `Bloque principal · ${repsCount}×${repWorkMin} min ${mainZone}`,
        isIntervals: true,
        repsCount,
        repWorkMin,
        repWorkLabel: `${repWorkMin} min · ${mainZone === "Z3" ? "4:35 /km" : "4:20 /km"}`,
        repRecoveryMin,
        repRecoveryZone: "Z1",
        repRecoveryLabel: `${repRecoveryMin}:00 min trote suave Z1`,
        mainZone,
        cooldownMin,
        cooldownZone: "Z1",
        cooldownLabel: `${cooldownMin} min trote suave Z1`,
        fuelPreLabel: "Pre 40 g",
        fuelIntraLabel: `Solo agua intra · ${actualTotal}m`,
        isVetoOverride: false,
        storedPlanTitle,
        segments: buildSegmentsFromRunConfig(config),
        breakdownSummary: formatBreakdownSummary(config),
        metricsLine: `${actualTotal} min · ${estKm} · Carga +${loadDelta} · ${ZONE_LABELS_ES[mainZone]}`,
        aiLine: RUNNING_AI_LINE,
      };
    }

    if (repMeterMatch?.[1] && repMeterMatch[2]) {
      const repsCount = Math.max(2, Math.min(10, Number(repMeterMatch[1])));
      const meters = Number(repMeterMatch[2].replace(".", ""));
      const paceMinPerKm = mainZone === "Z5" ? 3.95 : 4.25;
      const repWorkMin = Math.max(1.5, Math.round((meters / 1000) * paceMinPerKm * 10) / 10);
      const repRecoveryMin = 2;
      const warmupMin = 10;
      const cooldownMin = 8;
      const actualTotal = Math.round(
        warmupMin + repsCount * repWorkMin + (repsCount - 1) * repRecoveryMin + cooldownMin,
      );
      const config = {
        warmupMin,
        warmupZone: "Z2" as const,
        isIntervals: true,
        repsCount,
        repWorkMin,
        repWorkDistanceM: meters,
        repRecoveryMin,
        repRecoveryZone: "Z1" as const,
        mainZone,
        cooldownMin,
        cooldownZone: "Z1" as const,
      };
      const estKm = formatKmEs(actualTotal * 0.195);
      const loadDelta = Math.round(actualTotal * 2.4);

      return {
        id: `day-${day.dayKey}-meter-intervals`,
        sessionKind: "intervals",
        badge: `${mainZone === "Z5" ? "VO2 MAX" : "UMBRAL"} · RUNNING`,
        title: day.title,
        subtitle: day.subtitle,
        durationMin: actualTotal,
        distanceKm: estKm,
        paceLabel: mainZone === "Z5" ? "3:55 /km" : "4:15 /km",
        hrRangeLabel: mainZone === "Z5" ? "FC 172–180 lpm" : "FC 162–172 lpm",
        rpeLabel: "RPE 8 · Exigente",
        loadDelta,
        warmupMin,
        warmupZone: "Z2",
        warmupLabel: `${warmupMin} min suave Z2 · Abierto (botón vuelta)`,
        mainBlockTitle: "Bloque principal · Repeticiones",
        isIntervals: true,
        repsCount,
        repWorkMin,
        repWorkDistanceM: meters,
        repWorkLabel: `${meters} m · ${mainZone === "Z5" ? "3:55 /km" : "4:15 /km"}`,
        repRecoveryMin,
        repRecoveryZone: "Z1",
        repRecoveryLabel: `${repRecoveryMin}:00 min trote suave`,
        mainZone,
        cooldownMin,
        cooldownZone: "Z1",
        cooldownLabel: `${cooldownMin} min trote Z1 · 5:30 /km`,
        fuelPreLabel: "Pre 45 g",
        fuelIntraLabel: `Solo agua intra · ${actualTotal}m`,
        isVetoOverride: false,
        storedPlanTitle,
        segments: buildSegmentsFromRunConfig(config),
        breakdownSummary: formatBreakdownSummary(config),
        metricsLine: `${actualTotal} min · ${estKm} · Carga +${loadDelta} · ${ZONE_LABELS_ES[mainZone]}`,
        aiLine: RUNNING_AI_LINE,
      };
    }

    // Continuous tempo / quality run (e.g. Tempo controlado Z3 · 45 min)
    const warmupMin = Math.max(8, Math.round(totalMin * 0.22));
    const cooldownMin = Math.max(7, Math.round(totalMin * 0.2));
    const mainMin = Math.max(12, totalMin - warmupMin - cooldownMin);
    const config = {
      warmupMin,
      warmupZone: "Z2" as const,
      isIntervals: false,
      repsCount: 1,
      repWorkMin: mainMin,
      repRecoveryMin: 0,
      repRecoveryZone: "Z1" as const,
      mainZone,
      cooldownMin,
      cooldownZone: "Z1" as const,
    };
    const estKm = formatKmEs(totalMin * 0.195);
    const loadDelta = Math.round(totalMin * 2.0);
    return {
      id: `day-${day.dayKey}-tempo`,
      sessionKind: "intervals",
      badge: `CALIDAD · ${mainZone}`,
      title: day.title,
      subtitle: day.subtitle,
      durationMin: totalMin,
      distanceKm: estKm,
      paceLabel: mainZone === "Z4" ? "4:25 /km" : "4:45 /km",
      hrRangeLabel: mainZone === "Z4" ? "FC 158–168 lpm" : "FC 150–162 lpm",
      rpeLabel: "RPE 7 · Controlado exigente",
      loadDelta,
      warmupMin,
      warmupZone: "Z2",
      warmupLabel: `${warmupMin} min suave Z2`,
      mainBlockTitle: `Bloque principal · Continuo ${mainZone}`,
      isIntervals: false,
      repsCount: 1,
      repWorkMin: mainMin,
      repWorkLabel: `${mainMin} min · ${mainZone === "Z4" ? "4:25 /km" : "4:45 /km"}`,
      repRecoveryMin: 0,
      repRecoveryZone: "Z1",
      repRecoveryLabel: "Sin pausas · Ritmo sostenido",
      mainZone,
      cooldownMin,
      cooldownZone: "Z1",
      cooldownLabel: `${cooldownMin} min trote suave Z1`,
      fuelPreLabel: "Pre 40 g",
      fuelIntraLabel: `Agua + electrolitos · ${totalMin}m`,
      isVetoOverride: false,
      storedPlanTitle,
      segments: buildSegmentsFromRunConfig(config),
      breakdownSummary: formatBreakdownSummary(config),
      metricsLine: `${totalMin} min · ${estKm} · Carga +${loadDelta} · ${ZONE_LABELS_ES[mainZone]}`,
      aiLine: RUNNING_AI_LINE,
    };
  }

  // 2. Long run
  if (/tirada larga|larga/i.test(combinedText)) {
    const isProgressive = /progresiva/i.test(combinedText);
    const warmupMin = Math.min(10, Math.max(6, Math.round(totalMin * 0.14)));
    const cooldownMin = Math.min(8, Math.max(5, Math.round(totalMin * 0.11)));
    const mainTotal = Math.max(20, totalMin - warmupMin - cooldownMin);
    const finishMin = isProgressive ? Math.max(10, Math.round(mainTotal * 0.28)) : undefined;
    const baseMainMin = finishMin ? mainTotal - finishMin : mainTotal;
    const config = {
      warmupMin,
      warmupZone: "Z1" as const,
      isIntervals: false,
      repsCount: 1,
      repWorkMin: baseMainMin,
      repRecoveryMin: 0,
      repRecoveryZone: "Z1" as const,
      mainZone: "Z2" as const,
      finishMin,
      finishZone: isProgressive ? ("Z3" as const) : undefined,
      cooldownMin,
      cooldownZone: "Z1" as const,
    };
    const estKm = formatKmEs(totalMin * 0.186);
    const loadDelta = Math.round(totalMin * 1.75);

    return {
      id: `day-${day.dayKey}-long-run`,
      sessionKind: "long_run",
      badge: isProgressive ? "TIRADA LARGA · Z2–Z3" : "TIRADA LARGA · Z2",
      title: day.title,
      subtitle: day.subtitle,
      durationMin: totalMin,
      distanceKm: estKm,
      paceLabel: "5:18 /km",
      hrRangeLabel: isProgressive ? "FC 142–158 lpm" : "FC 138–150 lpm",
      rpeLabel: isProgressive ? "RPE 6 · Fondo progresivo" : "RPE 5–6 · Fondo constante",
      loadDelta,
      warmupMin,
      warmupZone: "Z1",
      warmupLabel: `${warmupMin} min trote suave Z1`,
      mainBlockTitle: isProgressive
        ? "Bloque principal · Fondo Z2 + cierre Z3"
        : "Bloque principal · Fondo continuo Z2",
      isIntervals: false,
      repsCount: 1,
      repWorkMin: baseMainMin,
      repWorkLabel: finishMin
        ? `${baseMainMin} min Z2 + ${finishMin} min Z3`
        : `${baseMainMin} min · 5:18 /km`,
      repRecoveryMin: 0,
      repRecoveryZone: "Z1",
      repRecoveryLabel:
        totalMin >= 60 ? "Hidratación + 1 gel cada 35 min" : "Hidratación constante",
      mainZone: "Z2",
      finishMin,
      finishZone: isProgressive ? "Z3" : undefined,
      cooldownMin,
      cooldownZone: "Z1",
      cooldownLabel: `${cooldownMin} min trote suave Z1`,
      fuelPreLabel: totalMin >= 65 ? "Pre 55 g" : "Pre 40 g",
      fuelIntraLabel:
        totalMin >= 60 ? `30 g CH/h + agua · ${totalMin}m` : `Solo agua intra · ${totalMin}m`,
      isVetoOverride: false,
      storedPlanTitle,
      segments: buildSegmentsFromRunConfig(config),
      breakdownSummary: formatBreakdownSummary(config),
      metricsLine: `${totalMin} min · ${estKm} · Carga +${loadDelta} · ${
        isProgressive ? "Aeróbico progresivo" : ZONE_LABELS_ES.Z2
      }`,
      aiLine: RUNNING_AI_LINE,
    };
  }

  // 3. Easy run / aerobic rodaje (including Z2–Z3 controlled runs and hybrid-day runs)
  const hasZ3Finish = /z2[–-]z3/i.test(combinedText);
  const warmupMin = Math.min(8, Math.max(5, Math.round(totalMin * 0.14)));
  const cooldownMin = Math.min(7, Math.max(5, Math.round(totalMin * 0.13)));
  const mainTotal = Math.max(12, totalMin - warmupMin - cooldownMin);
  const finishMin = hasZ3Finish ? Math.max(8, Math.round(mainTotal * 0.35)) : undefined;
  const baseMainMin = finishMin ? mainTotal - finishMin : mainTotal;
  const config = {
    warmupMin,
    warmupZone: "Z1" as const,
    isIntervals: false,
    repsCount: 1,
    repWorkMin: baseMainMin,
    repRecoveryMin: 0,
    repRecoveryZone: "Z1" as const,
    mainZone: "Z2" as const,
    finishMin,
    finishZone: hasZ3Finish ? ("Z3" as const) : undefined,
    cooldownMin,
    cooldownZone: "Z1" as const,
  };
  const estKm = formatKmEs(totalMin * 0.185);
  const loadDelta = Math.max(30, Math.round(totalMin * 1.45));

  return {
    id: `day-${day.dayKey}-easy-run`,
    sessionKind: "easy_run",
    badge: hasZ3Finish ? "AERÓBICO CONTROLADO · Z2–Z3" : "AERÓBICO SUAVE · Z2",
    title: day.title,
    subtitle: day.subtitle,
    durationMin: totalMin,
    distanceKm: estKm,
    paceLabel: hasZ3Finish ? "5:05 /km" : "5:20 /km",
    hrRangeLabel: hasZ3Finish ? "FC 140–156 lpm" : "FC 136–148 lpm",
    rpeLabel: hasZ3Finish ? "RPE 5–6 · Controlado" : "RPE 4–5 · Suave aeróbico",
    loadDelta,
    warmupMin,
    warmupZone: "Z1",
    warmupLabel: `${warmupMin} min trote muy suave Z1`,
    mainBlockTitle: hasZ3Finish
      ? "Bloque principal · Aeróbico Z2–Z3"
      : "Bloque principal · Aeróbico suave Z2",
    isIntervals: false,
    repsCount: 1,
    repWorkMin: baseMainMin,
    repWorkLabel: finishMin
      ? `${baseMainMin} min Z2 + ${finishMin} min Z3`
      : `${baseMainMin} min · 5:20 /km`,
    repRecoveryMin: 0,
    repRecoveryZone: "Z1",
    repRecoveryLabel: "Sin pausas · Cadencia fluida",
    mainZone: "Z2",
    finishMin,
    finishZone: hasZ3Finish ? "Z3" : undefined,
    cooldownMin,
    cooldownZone: "Z1",
    cooldownLabel: `${cooldownMin} min soltura suave Z1`,
    fuelPreLabel: "Pre 30 g",
    fuelIntraLabel: `Solo agua intra · ${totalMin}m`,
    isVetoOverride: false,
    storedPlanTitle,
    segments: buildSegmentsFromRunConfig(config),
    breakdownSummary: formatBreakdownSummary(config),
    metricsLine: `${totalMin} min · ${estKm} · Carga +${loadDelta} · ${
      hasZ3Finish ? "Zona Z2–Z3" : ZONE_LABELS_ES.Z2
    }`,
    aiLine: RUNNING_AI_LINE,
  };
}
