import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SCENARIO_TO_DEMO_USER_ID } from "./data/dashboardMapper";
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

/** Today's session kind and decision of each demo profile, read from the committed Coach snapshots. */
function snapshotOf(userId: string): { sessionKind: string; decision: string } {
  const seed = readFileSync(join(__dirname, "../../../api/db/seed_demo_prescriptions.sql"), "utf8");
  const row = seed
    .split(/\r?\n/)
    .find((line) => line.includes(`VALUES ('${userId}'`) && line.includes("'planned_workout'"));
  const sessionKind = row?.match(/"session_kind": "([a-z_]+)"/)?.[1];
  const decision = row?.match(/'([a-z_]+)'::decision_status_type/)?.[1];
  if (!sessionKind || !decision) throw new Error(`No planned_workout snapshot for ${userId}`);
  return { sessionKind, decision };
}

// A run day may carry the light upper-body gym on top (ADR-012), which makes it "hybrid".
const SESSION_TYPES_OF_KIND: Record<string, string[]> = {
  rest: ["rest"],
  easy_run: ["run", "hybrid"],
  quality_run: ["run", "hybrid"],
  double_run_strength: ["hybrid"],
};

describe("every demo scenario plans what its stored plan and Coach snapshot say (S-1)", () => {
  it.each(Object.entries(SCENARIO_TO_DEMO_USER_ID))(
    "%s today matches the %s snapshot",
    (scenarioId, userId) => {
      const profile = createScenarioProfile(scenarioId as keyof typeof SCENARIO_TO_DEMO_USER_ID);
      const today = profile.week1Days.find((day) => day.status === "today");
      const snapshot = snapshotOf(userId);

      expect(profile.dailyDecisionContext?.savedKind).toBe(snapshot.sessionKind);
      expect(SESSION_TYPES_OF_KIND[snapshot.sessionKind]).toContain(today?.sessionType);
      // A veto day is a rest the Coach states; every other demo keeps the plan.
      expect(profile.briefing.hasSafetyVeto).toBe(snapshot.decision === "rest");
      expect(profile.briefing.proposedTitle).toContain(today?.title ?? "never");
    },
  );

  // demo-optimo: stored plan day 2026-12-05 and its planned_workout snapshot are a Z4 quality run.
  it("hybrid_optimal today is the Z4 quality run, with the light upper-body gym on top", () => {
    const profile = createScenarioProfile("hybrid_optimal");
    const today = profile.week1Days.find((day) => day.status === "today");

    expect(today?.title).toBe("Sesión de calidad Z4 · 50 min");
    expect(profile.briefing.proposedTitle).toBe(`${today?.title} + Tren Superior A`);
    expect(profile.briefing.storedPlanTitle).toBe(profile.briefing.proposedTitle);
    expect(resolveRunPrescription({ day: today }).sessionKind).toBe("intervals");
  });

  it("fatigue_veto keeps the safety rule: a stated rest, never a session above the cap", () => {
    const profile = createScenarioProfile("fatigue_veto");
    const today = profile.week1Days.find((day) => day.status === "today");

    expect(today?.sessionType).toBe("rest");
    expect(profile.briefing.kind).toBe("safety_veto");
    expect(profile.briefing.canKeepPlan).toBe(false);
    expect(profile.dailyDecisionContext?.safetyFlags).toContain("VETO_Z4_Z5");
  });
});
