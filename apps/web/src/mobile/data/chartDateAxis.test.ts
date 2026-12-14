import { describe, expect, it } from "vitest";
import {
  columnCenterPct,
  formatCompactWorkoutDateEs,
  formatDayMonthShortEs,
  formatLongDateEs,
  formatWeekdayDayShortEs,
  getTodayIsoMadrid,
  getWeekdayKeyFromIso,
  lastNDays,
  shiftIsoDate,
} from "./chartDateAxis";

describe("chartDateAxis (shared date & weekday axis helper)", () => {
  it("builds lastNDays ending on demo API today (Saturday 2026-12-05) with real weekdays and today rightmost", () => {
    const slots = lastNDays("2026-12-05", 7);

    expect(slots).toHaveLength(7);
    expect(slots.map((s) => s.isoDate)).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(slots.map((s) => s.weekdayKey)).toEqual(["D", "L", "M", "X", "J", "V", "S"]);
    expect(slots.map((s) => s.shortDateLabel)).toEqual([
      "29 nov",
      "30 nov",
      "1 dic",
      "2 dic",
      "3 dic",
      "4 dic",
      "5 dic",
    ]);
    expect(slots.map((s) => s.isToday)).toEqual([false, false, false, false, false, false, true]);
    expect(slots.at(-1)?.isoDate).toBe("2026-12-05");
    expect(slots.at(-1)?.weekdayKey).toBe("S");
  });

  it("rotates weekday labels for every day of the week (no fixed Mon-Sun axis)", () => {
    // Monday 2026-11-30 -> ends on L
    expect(lastNDays("2026-11-30", 7).map((s) => s.weekdayKey)).toEqual([
      "M",
      "X",
      "J",
      "V",
      "S",
      "D",
      "L",
    ]);
    // Wednesday 2026-12-02 -> ends on X
    expect(lastNDays("2026-12-02", 7).map((s) => s.weekdayKey)).toEqual([
      "J",
      "V",
      "S",
      "D",
      "L",
      "M",
      "X",
    ]);
    // Friday 2026-12-04 -> ends on V
    expect(lastNDays("2026-12-04", 7).map((s) => s.weekdayKey)).toEqual([
      "S",
      "D",
      "L",
      "M",
      "X",
      "J",
      "V",
    ]);
    // Sunday 2026-12-06 -> ends on D
    expect(lastNDays("2026-12-06", 7).map((s) => s.weekdayKey)).toEqual([
      "L",
      "M",
      "X",
      "J",
      "V",
      "S",
      "D",
    ]);
  });

  it("supports 14D and 30D ranges across month, year, and leap-year boundaries without off-by-one", () => {
    const slots30 = lastNDays("2026-12-05", 30);
    expect(slots30).toHaveLength(30);
    expect(slots30[0]?.isoDate).toBe("2026-11-06");
    expect(slots30[0]?.shortDateLabel).toBe("6 nov");
    expect(slots30[0]?.weekdayKey).toBe("V");
    expect(slots30[14]?.isoDate).toBe("2026-11-20");
    expect(slots30[29]?.isoDate).toBe("2026-12-05");
    expect(slots30[29]?.isToday).toBe(true);
    expect(slots30.filter((s) => s.isToday)).toHaveLength(1);

    // Year rollover
    const newYear = lastNDays("2027-01-03", 7);
    expect(newYear.map((s) => s.isoDate)).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
    expect(newYear.map((s) => s.weekdayKey)).toEqual(["L", "M", "X", "J", "V", "S", "D"]);

    // Leap year Feb 29 (2028)
    const leap = lastNDays("2028-03-02", 5);
    expect(leap.map((s) => s.isoDate)).toEqual([
      "2028-02-27",
      "2028-02-28",
      "2028-02-29",
      "2028-03-01",
      "2028-03-02",
    ]);
  });

  it("resolves Europe/Madrid today across UTC midnight and DST transitions", () => {
    // Winter (CET = UTC+1): 23:30 UTC on Dec 4 is already Dec 5 00:30 in Europe/Madrid
    expect(getTodayIsoMadrid(new Date("2026-12-04T23:30:00Z"))).toBe("2026-12-05");
    // Winter (CET = UTC+1): 22:30 UTC on Dec 4 is still Dec 4 23:30 in Europe/Madrid
    expect(getTodayIsoMadrid(new Date("2026-12-04T22:30:00Z"))).toBe("2026-12-04");
    // Summer (CEST = UTC+2): 22:30 UTC on Jul 10 is already Jul 11 00:30 in Europe/Madrid
    expect(getTodayIsoMadrid(new Date("2026-07-10T22:30:00Z"))).toBe("2026-07-11");
  });

  it("computes column center percentages matching an N-column CSS grid", () => {
    expect(columnCenterPct(0, 7)).toBeCloseTo(7.1428, 3);
    expect(columnCenterPct(3, 7)).toBeCloseTo(50, 5);
    expect(columnCenterPct(6, 7)).toBeCloseTo(92.8571, 3);
    expect(columnCenterPct(0, 30)).toBeCloseTo(1.6667, 3);
    expect(columnCenterPct(29, 30)).toBeCloseTo(98.3333, 3);
  });

  it("formats Spanish dates and shifts ISO dates deterministically", () => {
    expect(getWeekdayKeyFromIso("2026-12-05")).toBe("S");
    expect(formatDayMonthShortEs("2026-12-05")).toBe("5 dic");
    expect(formatLongDateEs("2026-12-05")).toBe("Sábado, 5 de diciembre de 2026");
    expect(formatWeekdayDayShortEs("2026-12-05")).toBe("Sábado, 5 dic");
    expect(formatCompactWorkoutDateEs("2026-12-05")).toBe("Sáb, 5 dic");
    expect(shiftIsoDate("2026-12-05", -6)).toBe("2026-11-29");
    expect(() => lastNDays("2026-02-30", 7)).toThrow(RangeError);
  });
});
