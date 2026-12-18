import { afterEach, describe, expect, it } from "vitest";
import {
  addDaysIso,
  calculateWeeksUntilRace,
  formatFullRaceDate,
  formatLocalIsoDate,
  formatShortDayLabel,
  formatShortRaceDate,
  formatWeekDateRange,
  parseIsoDateParts,
  planWeeksUntilRace,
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

  it("counts weeks the same way across DST changes, year ends and leap days", () => {
    // 2027-03-28 and 2027-10-31 are DST changes in Madrid; 2028-02-29 is a leap day.
    expect(calculateWeeksUntilRace("2027-04-04", "2027-03-28")).toBe(1);
    expect(calculateWeeksUntilRace("2027-11-07", "2027-10-31")).toBe(1);
    expect(calculateWeeksUntilRace("2028-01-07", "2027-12-31")).toBe(1);
    expect(calculateWeeksUntilRace("2028-03-07", "2028-02-29")).toBe(1);
  });
});

describe("planWeeksUntilRace (the API periodize count: days // 7 + 1)", () => {
  it.each([
    ["2026-12-06", 1],
    ["2026-12-11", 1],
    ["2026-12-12", 2],
    ["2027-01-22", 7], // 48 days: a 10K is short (< 8)
    ["2027-01-23", 8], // 49 days: a 10K is not short, though it rounds to 7 weeks
    ["2027-01-26", 8], // 52 days
    ["2027-01-27", 8], // 53 days
  ])("from 2026-12-05 to %s is %i plan weeks", (raceIso, weeks) => {
    expect(planWeeksUntilRace(raceIso, "2026-12-05")).toBe(weeks);
  });

  it("differs from the rounded display weeks just under a week boundary", () => {
    expect(calculateWeeksUntilRace("2027-01-23", "2026-12-05")).toBe(7);
    expect(planWeeksUntilRace("2027-01-23", "2026-12-05")).toBe(8);
  });

  it("counts across a leap day and DST changes without drifting", () => {
    expect(planWeeksUntilRace("2028-03-07", "2028-02-29")).toBe(2);
    expect(planWeeksUntilRace("2027-04-03", "2027-03-27")).toBe(2);
    expect(planWeeksUntilRace("2027-11-06", "2027-10-30")).toBe(2);
  });

  it("returns 1 for a past or malformed date", () => {
    expect(planWeeksUntilRace("2026-12-01", "2026-12-05")).toBe(1);
    expect(planWeeksUntilRace("bad", "2026-12-05")).toBe(1);
  });
});

describe("formatLocalIsoDate under hostile time zones and instants", () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = originalTz;
  });

  it.each([
    // [TZ, instant, expected local day]
    ["Europe/Madrid", "2026-03-28T23:30:00Z", "2026-03-29"], // 00:30 on the spring-forward day
    ["Europe/Madrid", "2026-03-29T01:30:00Z", "2026-03-29"], // 03:30, after the 02:00 gap
    ["Europe/Madrid", "2026-10-25T00:30:00Z", "2026-10-25"], // 02:30 CEST, the hour that repeats
    ["Europe/Madrid", "2026-10-25T01:30:00Z", "2026-10-25"], // 02:30 CET, the repeat
    ["Europe/Madrid", "2026-12-31T22:59:00Z", "2026-12-31"], // 23:59 on 31 December
    ["Europe/Madrid", "2026-12-31T23:00:00Z", "2027-01-01"], // 00:00 on 1 January
    ["Europe/Madrid", "2028-02-29T22:30:00Z", "2028-02-29"], // 23:30 on a leap day
    ["America/Los_Angeles", "2027-01-01T05:00:00Z", "2026-12-31"],
    ["Pacific/Kiritimati", "2026-12-31T10:00:00Z", "2027-01-01"],
    ["UTC", "2026-12-31T23:59:00Z", "2026-12-31"],
  ])("in %s at %s the local day is %s", (tz, instant, expected) => {
    process.env.TZ = tz;
    expect(formatLocalIsoDate(new Date(instant))).toBe(expected);
  });
});
