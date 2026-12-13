import type { TrainingGoal } from "../types";

export type RaceGoal = Exclude<TrainingGoal, "fitness">;

export interface RaceLeadTimeAssessment {
  goal: TrainingGoal;
  weeksUntilRace: number;
  minimumWeeks: number | null;
  isShortLeadTime: boolean;
}

export type RaceLeadTimeLookup = (
  goal: TrainingGoal,
  weeksUntilRace: number,
) => RaceLeadTimeAssessment;

export const MINIMUM_LEAD_TIME_WEEKS: Readonly<Record<RaceGoal, number>> = {
  "5k": 6,
  "10k": 8,
  half: 10,
  hyrox: 10,
  marathon: 16,
};

export function getMinimumLeadTimeWeeks(goal: TrainingGoal): number | null {
  if (goal === "fitness") {
    return null;
  }
  return MINIMUM_LEAD_TIME_WEEKS[goal];
}

export function assessRaceLeadTime(
  goal: TrainingGoal,
  weeksUntilRace: number,
): RaceLeadTimeAssessment {
  const minimumWeeks = getMinimumLeadTimeWeeks(goal);
  return {
    goal,
    weeksUntilRace,
    minimumWeeks,
    isShortLeadTime: minimumWeeks !== null && weeksUntilRace < minimumWeeks,
  };
}
