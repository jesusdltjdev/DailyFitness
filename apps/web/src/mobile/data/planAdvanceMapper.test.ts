import { describe, expect, it } from "vitest";
import { createScenarioProfile } from "../scenarios";
import { buildPlanAdvanceRequest, countFinishedWeekSessions } from "./planAdvanceMapper";

// The API contract (openapi.json) bounds a week at 14 sessions, 12 load weeks, 0-20000 AU.
const API_MAX_SESSIONS_PER_WEEK = 14;
const API_MAX_LOAD_WEEKS = 12;

describe("plan advance request stays inside the published API bounds", () => {
  it("caps the finished week's session counts at the API maximum", () => {
    const template = createScenarioProfile("missed_session").week1Days[0];
    if (!template) throw new Error("scenario has no week");
    const crowded = Array.from({ length: 20 }, () => ({
      ...template,
      sessionType: "run" as const,
      status: "completed" as const,
    }));

    expect(countFinishedWeekSessions(crowded)).toEqual({
      sessionsPlanned: API_MAX_SESSIONS_PER_WEEK,
      sessionsDone: API_MAX_SESSIONS_PER_WEEK,
    });
  });

  it("sends at most the last 12 weekly loads", () => {
    const loads = Array.from({ length: 20 }, (_, index) => index * 100);

    const request = buildPlanAdvanceRequest(createScenarioProfile("missed_session"), {
      weekly_load_au: loads,
    });

    expect(request.weekly_load_au).toEqual(loads.slice(-API_MAX_LOAD_WEEKS));
  });
});
