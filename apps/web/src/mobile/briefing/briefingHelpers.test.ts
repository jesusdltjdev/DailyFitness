import { describe, expect, it } from "vitest";
import {
  formatKcal,
  getMuscleSummaryText,
  getSleepStages,
  parseSleepMinutes,
} from "./briefingModel";

describe("parseSleepMinutes", () => {
  it.each([
    ["7 h 48 m", 468],
    ["8 h", 480],
    ["45 m", 45],
    ["", 0],
    ["sin datos", 0],
  ])("parses %j as %i minutes", (label, expected) => {
    expect(parseSleepMinutes(label)).toBe(expected);
  });
});

describe("getSleepStages", () => {
  it("returns no stages without a sleep score", () => {
    expect(getSleepStages(0)).toEqual([]);
    expect(getSleepStages(-5)).toEqual([]);
  });

  it("returns four Spanish-labelled stages in fixed order", () => {
    const stages = getSleepStages(80);
    expect(stages.map((s) => s.key)).toEqual(["deep", "rem", "light", "awake"]);
    expect(stages.map((s) => s.label)).toEqual(["Profundo", "REM", "Ligero", "Despierto"]);
  });

  it("keeps percentages summing to 100 for a typical score", () => {
    const total = getSleepStages(80).reduce((sum, s) => sum + s.percent, 0);
    expect(total).toBe(100);
  });

  it("falls back to 7h24 when the duration label is unparseable", () => {
    const deep = getSleepStages(80, "sin datos")[0];
    expect(deep?.durationLabel).toMatch(/^\d+h \d{2}m$/);
  });

  it("formats sub-hour stage durations without hours", () => {
    const awake = getSleepStages(80, "3 h")[3];
    expect(awake?.durationLabel).toMatch(/^\d+m$/);
  });
});

describe("formatKcal", () => {
  it("rounds and groups thousands in es-ES", () => {
    expect(formatKcal(2480.4)).toBe("2.480");
    expect(formatKcal(999.6)).toBe("1.000");
    expect(formatKcal(0)).toBe("0");
  });
});

describe("getMuscleSummaryText", () => {
  it("falls back to full body for no groups", () => {
    expect(getMuscleSummaryText([])).toBe("Cuerpo completo");
  });

  it("lists up to three primary groups", () => {
    expect(getMuscleSummaryText(["chest", "back"])).toBe("Primarios: Pecho, Espalda");
  });

  it("splits primary and secondary groups after three", () => {
    expect(getMuscleSummaryText(["quads", "glutes", "hamstrings", "calves", "core"])).toBe(
      "Primarios: Cuádriceps, Glúteos, Isquiotibiales · Sec.: Gemelos, Core",
    );
  });
});
