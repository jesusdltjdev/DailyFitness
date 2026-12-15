import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  calculateWeeksUntilRace,
  formatFullRaceDate,
  formatLocalIsoDate,
  formatShortDayLabel,
  formatShortRaceDate,
  formatWeekDateRange,
  parseIsoDateParts,
  toIsoDate,
} from "./dateUtils";

describe("dateUtils", () => {
  it("parses a valid ISO date", () => {
    expect(parseIsoDateParts("2026-12-04")).toEqual({ year: 2026, month: 12, day: 4 });
  });

  it.each(["2026-13-01", "2026-00-10", "2026-12-32", "2026-12-00", "04/12/2026", "", "2026-1-1"])(
    "rejects malformed date %j",
    (value) => {
      expect(parseIsoDateParts(value)).toBeNull();
    },
  );

  it("zero-pads month and day, with a zero-based month index", () => {
    expect(toIsoDate(2027, 0, 5)).toBe("2027-01-05");
    expect(toIsoDate(2027, 11, 31)).toBe("2027-12-31");
  });

  it("formats a local date as ISO", () => {
    expect(formatLocalIsoDate(new Date(2026, 2, 9))).toBe("2026-03-09");
  });

  it("adds days across month and year boundaries and leap days", () => {
    expect(addDaysIso("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDaysIso("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDaysIso("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("returns invalid input unchanged when adding days", () => {
    expect(addDaysIso("nope", 4)).toBe("nope");
  });

  it("formats short race date in Spanish and handles null/invalid", () => {
    expect(formatShortRaceDate("2027-04-18")).toBe("18 abr 2027");
    expect(formatShortRaceDate(null)).toBeNull();
    expect(formatShortRaceDate("bad")).toBe("bad");
  });

  it("formats the full race date with Spanish weekday", () => {
    expect(formatFullRaceDate("2026-12-04")).toBe("Viernes, 4 dic 2026");
    expect(formatFullRaceDate("2026-12-06")).toBe("Domingo, 6 dic 2026");
    expect(formatFullRaceDate("bad")).toBe("bad");
  });

  it("formats a short day label", () => {
    expect(formatShortDayLabel("2026-12-07")).toBe("Lun 7 dic");
    expect(formatShortDayLabel("2026-12-09")).toBe("Mié 9 dic");
    expect(formatShortDayLabel("x")).toBe("x");
  });

  it("formats a week range inside one month", () => {
    expect(formatWeekDateRange("2026-12-07")).toBe("7 – 13 dic");
  });

  it("formats a week range spanning two months", () => {
    expect(formatWeekDateRange("2026-12-28")).toBe("28 dic – 3 ene");
    expect(formatWeekDateRange("bad")).toBe("bad");
  });

  it("calculates weeks until race with a minimum of one", () => {
    expect(calculateWeeksUntilRace("2027-01-01", "2026-12-04")).toBe(4);
    expect(calculateWeeksUntilRace("2026-12-05", "2026-12-04")).toBe(1);
    expect(calculateWeeksUntilRace("2026-12-15", "2026-12-04")).toBe(2);
    expect(calculateWeeksUntilRace("2026-12-15", "2026-12-04")).toBe(2);
    expect(calculateWeeksUntilRace("2020-01-01", "2026-12-04")).toBe(1);
    expect(calculateWeeksUntilRace("bad", "2026-12-04")).toBe(1);
  });

  it("defaults the reference date to the canonical mock date", () => {
    expect(calculateWeeksUntilRace("2027-03-05")).toBe(
      calculateWeeksUntilRace("2027-03-05", "2026-12-04"),
    );
  });
});
