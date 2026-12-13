import type {
  PlanBlockStep,
  PlanBlockSummary,
  PlanTaperMarker,
  TrainingGoal,
  WeekOutline,
  WeekPhase,
} from "../types";

export interface ResolvedWeekChip {
  chipTitle: string;
  phase: WeekPhase;
  phaseLabel: string;
  isTaperWeek: boolean;
}

const DEFAULT_PHASE_BY_WEEK: Record<1 | 2 | 3 | 4, { phase: WeekPhase; label: string }> = {
  1: { phase: "detailed", label: "Detallada" },
  2: { phase: "load", label: "Carga" },
  3: { phase: "load_plus", label: "Carga +" },
  4: { phase: "deload", label: "Descarga" },
};

const GOAL_SHORT_LABELS: Record<TrainingGoal, string> = {
  "5k": "5K",
  "10k": "10K",
  half: "21K",
  marathon: "42K",
  hyrox: "Hyrox",
  fitness: "Salud",
};

const SPANISH_SHORT_MONTHS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

function parseIsoDateUtc(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(Date.UTC(year, month - 1, day));
}

function formatTaperRange(raceDateIso: string, weeksCount: 1 | 2): string {
  const end = parseIsoDateUtc(raceDateIso);
  if (!end) {
    return weeksCount === 2 ? "5–18 abr" : "12–18 abr";
  }
  const spanDays = weeksCount === 2 ? 13 : 6;
  const start = new Date(end.getTime() - spanDays * 24 * 60 * 60 * 1000);
  const startDay = start.getUTCDate();
  const endDay = end.getUTCDate();
  const startMonth = SPANISH_SHORT_MONTHS[start.getUTCMonth()] ?? "abr";
  const endMonth = SPANISH_SHORT_MONTHS[end.getUTCMonth()] ?? "abr";

  if (startMonth === endMonth) {
    return `${startDay}–${endDay} ${endMonth}`;
  }
  return `${startDay} ${startMonth}–${endDay} ${endMonth}`;
}

/** ADR-012 taper duration: 1 week for 5K/10K, 2 weeks for 21K/42K/Hyrox, none without race date. */
export function getTaperWeeksForGoal(goal: TrainingGoal): 1 | 2 | null {
  switch (goal) {
    case "5k":
    case "10k":
      return 1;
    case "half":
    case "marathon":
    case "hyrox":
      return 2;
    case "fitness":
      return null;
  }
}

export function buildPlanBlockSummary(options: {
  goal: TrainingGoal;
  raceDate: string | null;
  currentBlock?: 1 | 2 | 3 | 4;
}): PlanBlockSummary {
  const currentBlock = options.currentBlock ?? 2;
  const taperWeeks = options.raceDate ? getTaperWeeksForGoal(options.goal) : null;

  const taper: PlanTaperMarker | null =
    options.raceDate && taperWeeks !== null
      ? {
          blockNumber: 4,
          dateRangeLabel: formatTaperRange(options.raceDate, taperWeeks),
          weeksCount: taperWeeks,
          goalShortLabel: GOAL_SHORT_LABELS[options.goal],
        }
      : null;

  const baseLabels: Record<1 | 2 | 3 | 4, string> = {
    1: "Base",
    2: "Carga",
    3: "Específ.",
    4: taper ? "Taper" : "Descarga",
  };

  const blocks: PlanBlockStep[] = ([1, 2, 3, 4] as const).map((blockNumber) => {
    const code = `B${blockNumber}` as const;
    if (blockNumber === currentBlock) {
      return {
        blockNumber,
        code,
        label: blockNumber === 4 && taper ? "Taper" : "Actual",
        status: blockNumber === 4 && taper ? "taper" : "current",
      };
    }
    if (blockNumber === 4 && taper) {
      return {
        blockNumber,
        code,
        label: "Taper",
        status: "taper",
      };
    }
    return {
      blockNumber,
      code,
      label: baseLabels[blockNumber],
      status: blockNumber < currentBlock ? "completed" : "upcoming",
    };
  });

  return {
    currentBlock,
    totalBlocks: 4,
    cadenceLabel: "3 carga + 1 descarga",
    blocks,
    taper,
  };
}

export function resolveWeekChipData(week: WeekOutline): ResolvedWeekChip {
  const fallback = DEFAULT_PHASE_BY_WEEK[week.weekNumber];
  const phase: WeekPhase = week.isTaperWeek
    ? "taper"
    : (week.phase ?? (week.isDetailed ? "detailed" : fallback.phase));

  const phaseLabel =
    week.phaseLabel ??
    (phase === "taper" ? "Taper" : week.isDetailed ? "Detallada" : fallback.label);

  const chipTitle =
    week.chipTitle ?? (week.isDetailed ? `Sem ${week.weekNumber} · 7 d` : `Sem ${week.weekNumber}`);

  return {
    chipTitle,
    phase,
    phaseLabel,
    isTaperWeek: Boolean(week.isTaperWeek || phase === "taper"),
  };
}

export function formatBlockCadenceLine(planBlocks: PlanBlockSummary): string {
  if (planBlocks.taper) {
    const { blockNumber, weeksCount } = planBlocks.taper;
    return `${planBlocks.cadenceLabel} · Taper marcado en Bloque ${blockNumber} (${weeksCount} sem)`;
  }
  return `${planBlocks.cadenceLabel} · Ciclos rodantes sin fecha de carrera`;
}

export function enrichFourWeekOutline(outline: readonly WeekOutline[]): WeekOutline[] {
  return outline.map((week) => {
    const resolved = resolveWeekChipData(week);
    return {
      ...week,
      chipTitle: resolved.chipTitle,
      phase: resolved.phase,
      phaseLabel: resolved.phaseLabel,
      isTaperWeek: resolved.isTaperWeek,
    };
  });
}
