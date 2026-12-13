import { describe, expect, it } from "vitest";
import {
  assessRaceLeadTime,
  getMinimumLeadTimeWeeks,
  MINIMUM_LEAD_TIME_WEEKS,
  type RaceGoal,
} from "./raceLeadTime";

describe("raceLeadTime", () => {
  it.each<[RaceGoal, number]>([
    ["5k", 6],
    ["10k", 8],
    ["half", 10],
    ["hyrox", 10],
    ["marathon", 16],
  ])("returns ADR-012 minimum lead time for %s (%i weeks)", (goal, expectedMinimum) => {
    expect(MINIMUM_LEAD_TIME_WEEKS[goal]).toBe(expectedMinimum);
    expect(getMinimumLeadTimeWeeks(goal)).toBe(expectedMinimum);

    expect(assessRaceLeadTime(goal, expectedMinimum - 1)).toEqual({
      goal,
      weeksUntilRace: expectedMinimum - 1,
      minimumWeeks: expectedMinimum,
      isShortLeadTime: true,
    });

    expect(assessRaceLeadTime(goal, expectedMinimum)).toEqual({
      goal,
      weeksUntilRace: expectedMinimum,
      minimumWeeks: expectedMinimum,
      isShortLeadTime: false,
    });

    expect(assessRaceLeadTime(goal, expectedMinimum + 4)).toEqual({
      goal,
      weeksUntilRace: expectedMinimum + 4,
      minimumWeeks: expectedMinimum,
      isShortLeadTime: false,
    });
  });

  it("returns null minimum lead time and never flags fitness as short lead time", () => {
    expect(getMinimumLeadTimeWeeks("fitness")).toBeNull();
    expect(assessRaceLeadTime("fitness", 1)).toEqual({
      goal: "fitness",
      weeksUntilRace: 1,
      minimumWeeks: null,
      isShortLeadTime: false,
    });
  });
});
