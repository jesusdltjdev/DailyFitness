import { describe, expect, it } from "vitest";
import { createScenarioProfile } from "../scenarios";
import { DEMO_DASHBOARD_FIXTURES } from "./dashboardFixtures";
import { formatSleepWindowEs, mapApiDashboardToView } from "./dashboardMapper";
import { formatSleepDeltaEs, syncProfileMetricsFromDashboard } from "./profileMetricsSync";

describe("formatSleepDeltaEs", () => {
  it.each([
    [7.86, 7.6314, "+14 min vs media"],
    [4.46, 5.9014, "−1 h 26 m vs media"],
    [7.19, 7.2114, "−2 min vs media"],
    [8, 7, "+1 h vs media"],
    [7, 7, "+0 min vs media"],
  ])("today %s h vs average %s h -> %s", (today, avg, expected) => {
    expect(formatSleepDeltaEs(today, avg)).toBe(expected);
  });
});

describe("formatSleepWindowEs", () => {
  it.each([
    [472, 432, " – ", "23:20 – 07:12"],
    [268, 385, " – ", "01:57 – 06:25"],
    [431, 432, "–", "00:01–07:12"],
  ])("%s min ending at minute %s -> %s", (minutes, wake, separator, expected) => {
    expect(formatSleepWindowEs(minutes, wake, separator)).toBe(expected);
  });
});

describe("syncProfileMetricsFromDashboard", () => {
  it("keeps the profile snapshot where the API has no value for the day", () => {
    const profile = createScenarioProfile("hybrid_optimal");
    const snapshot = structuredClone(DEMO_DASHBOARD_FIXTURES.hybrid_optimal);
    const today = snapshot.days.find((day) => day.date === snapshot.as_of);
    if (!today) throw new Error("snapshot has no as_of day");
    today.sleep_hours = null;
    today.sleep_efficiency_pct = null;
    today.hrv_ms = null;
    today.hr_rest_bpm = null;

    const synced = syncProfileMetricsFromDashboard(
      profile,
      mapApiDashboardToView(snapshot, "hybrid_optimal"),
    );

    expect(synced.health.sleepDurationLabel).toBe(profile.health.sleepDurationLabel);
    expect(synced.health.sleepEfficiencyPct).toBe(profile.health.sleepEfficiencyPct);
    expect(synced.health.hrvMs).toBe(profile.health.hrvMs);
    expect(synced.health.restingHrBpm).toBe(profile.health.restingHrBpm);
    expect(synced.briefing).toBe(profile.briefing);
  });
});
