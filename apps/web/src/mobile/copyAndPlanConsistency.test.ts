import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createScenarioProfile } from "./scenarios";
import { resolveRunPrescription } from "./tabs/workoutStructure";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

describe("one Spanish name for the 0-100 fitness metric (F-016)", () => {
  it("never shows the English 'Fitness Score' label in the phone UI", () => {
    const offenders = sourceFiles(join(__dirname))
      .filter((file) => readFileSync(file, "utf8").includes("Fitness Score"))
      .map((file) => file.replace(__dirname, ""));
    expect(offenders).toEqual([]);
  });
});

describe("the default scenario plans what the stored demo plan and Coach snapshot say (S-1)", () => {
  // demo-optimo: stored plan day 2026-12-05 and its planned_workout snapshot are a Z4 quality run.
  it("hybrid_optimal today is the Z4 quality run, with the light upper-body gym on top", () => {
    const profile = createScenarioProfile("hybrid_optimal");
    const today = profile.week1Days.find((day) => day.status === "today");

    expect(today?.title).toBe("Sesión de calidad Z4 · 50 min");
    expect(profile.briefing.proposedTitle).toBe(`${today?.title} + Tren Superior A`);
    expect(profile.briefing.storedPlanTitle).toBe(profile.briefing.proposedTitle);
    expect(profile.dailyDecisionContext?.savedKind).toBe("quality_run");
    expect(resolveRunPrescription({ day: today }).sessionKind).toBe("intervals");
  });
});
