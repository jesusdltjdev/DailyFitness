import { afterEach, describe, expect, it, vi } from "vitest";
import { client } from "../../api/client";
import {
  buildRateLimitMessage,
  createApiDataSource,
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  DASHBOARD_NOT_FOUND_ERROR_MESSAGE,
  type PhoneDataSource,
  PLAN_ADVANCE_NETWORK_ERROR_MESSAGE,
  PLAN_PREVIEW_NETWORK_ERROR_MESSAGE,
  PRESCRIPTION_NETWORK_ERROR_MESSAGE,
  PRESCRIPTION_NOT_FOUND_ERROR_MESSAGE,
  RATE_LIMIT_ERROR_MESSAGE,
} from "../data";
import { createScenarioProfile, DEMO_INICIO_MISSED_SESSION_REQUEST } from "../scenarios";
import type { OnboardingPayload } from "../types";

afterEach(() => {
  vi.unstubAllGlobals();
});

const PAYLOAD: OnboardingPayload = {
  focus: "hybrid",
  goal: "10k",
  raceDate: "2027-04-18",
  availableDays: ["L", "X", "V", "S"],
  longRunDay: "S",
  hasGymAccess: true,
  runnerLevel: "intermediate",
  weeklyVolume: "10_25",
};

const missedProfile = createScenarioProfile("missed_session");
const advanceProfile = createScenarioProfile("hybrid_optimal");

const CALLS: ReadonlyArray<{
  name: string;
  run: (source: PhoneDataSource) => Promise<unknown>;
}> = [
  { name: "previewColdStartPlan", run: (s) => s.previewColdStartPlan(PAYLOAD) },
  {
    name: "replaceMissedSession",
    run: (s) =>
      s.replaceMissedSession({
        request: DEMO_INICIO_MISSED_SESSION_REQUEST,
        week1Days: missedProfile.week1Days,
        briefing: missedProfile.briefing,
      }),
  },
  {
    name: "decideDaily",
    run: (s) => s.decideDaily({ savedKind: "interval_run", safetyFlags: [], decision: "accept" }),
  },
  { name: "advanceWeeklyPlan", run: (s) => s.advanceWeeklyPlan({ profile: advanceProfile }) },
  { name: "getPrescription", run: (s) => s.getPrescription({ userId: "demo-optimo" }) },
  { name: "getDashboard", run: (s) => s.getDashboard("hybrid_optimal") },
  {
    name: "recalculateNutrition",
    run: (s) =>
      s.recalculateNutrition({
        scenarioId: "hybrid_optimal",
        planVariant: "total_rest",
        currentNutrition: advanceProfile.nutrition,
      }),
  },
];

function useFetch(handler: () => Response | Promise<Response>) {
  vi.stubGlobal("fetch", async () => handler());
  client.setConfig({ fetch: globalThis.fetch });
}

function problem(status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ detail: "x" }), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

describe("buildRateLimitMessage", () => {
  it.each([
    ["30", "Vuelve a intentarlo en 30 segundos."],
    ["1", "Vuelve a intentarlo en 1 segundo."],
    ["2.2", "Vuelve a intentarlo en 3 segundos."],
  ])("Retry-After %s shows the wait time", (value, tail) => {
    const message = buildRateLimitMessage(problem(429, { "Retry-After": value }));
    expect(message).toContain(tail);
  });

  it.each([[undefined], ["0"], ["abc"], ["-4"]])(
    "missing or invalid Retry-After (%s) falls back to the generic limit message",
    (value) => {
      const headers: Record<string, string> = value === undefined ? {} : { "Retry-After": value };
      expect(buildRateLimitMessage(problem(429, headers))).toBe(RATE_LIMIT_ERROR_MESSAGE);
    },
  );
});

describe.each(CALLS)("apiDataSource.$name failure states", ({ run }) => {
  const source = createApiDataSource();

  it("429 with Retry-After shows the limit message with the wait time", async () => {
    useFetch(() => problem(429, { "Retry-After": "12" }));
    await expect(run(source)).rejects.toMatchObject({
      status: 429,
      message: expect.stringContaining("en 12 segundos"),
    });
  });

  it("429 without Retry-After shows the generic limit message", async () => {
    useFetch(() => problem(429));
    await expect(run(source)).rejects.toMatchObject({
      status: 429,
      message: RATE_LIMIT_ERROR_MESSAGE,
    });
  });

  it("500 rejects with an honest message and the status, never a fake result", async () => {
    useFetch(() => problem(500));
    const error = await run(source).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as { status: number }).status).toBe(500);
    expect((error as Error).message).toMatch(/API|servicio|conexión/);
  });

  it("network error rejects with a null status and a Spanish retry hint", async () => {
    useFetch(() => {
      throw new TypeError("Failed to fetch");
    });
    const error = await run(source).then(
      () => null,
      (e: unknown) => e,
    );
    expect((error as { status: number | null }).status).toBeNull();
    expect((error as Error).message).toMatch(/inténtalo de nuevo/);
  });
});

describe("404 copy", () => {
  it("dashboard 404 says the profile has no data on the server", async () => {
    useFetch(() => problem(404));
    await expect(createApiDataSource().getDashboard("hybrid_optimal")).rejects.toMatchObject({
      message: DASHBOARD_NOT_FOUND_ERROR_MESSAGE,
    });
  });

  it("prescription 404 says no stored recommendation exists", async () => {
    useFetch(() => problem(404));
    await expect(
      createApiDataSource().getPrescription({ userId: "demo-optimo" }),
    ).rejects.toMatchObject({ message: PRESCRIPTION_NOT_FOUND_ERROR_MESSAGE });
  });
});

describe("generic copy is kept for non-429 failures", () => {
  it("uses the flow messages on 500 and network errors", async () => {
    useFetch(() => problem(500));
    await expect(createApiDataSource().getDashboard("hybrid_optimal")).rejects.toMatchObject({
      message: DASHBOARD_NETWORK_ERROR_MESSAGE,
    });
    await expect(createApiDataSource().previewColdStartPlan(PAYLOAD)).rejects.toMatchObject({
      message: PLAN_PREVIEW_NETWORK_ERROR_MESSAGE,
    });
    await expect(
      createApiDataSource().advanceWeeklyPlan({ profile: advanceProfile }),
    ).rejects.toMatchObject({ message: PLAN_ADVANCE_NETWORK_ERROR_MESSAGE });
    await expect(
      createApiDataSource().getPrescription({ userId: "demo-optimo" }),
    ).rejects.toMatchObject({ message: PRESCRIPTION_NETWORK_ERROR_MESSAGE });
  });
});

describe("empty history", () => {
  it("advanceWeeklyPlan without weekly history sends no weekly_load_au override", async () => {
    let sentBody: Record<string, unknown> = {};
    vi.stubGlobal("fetch", async (request: Request) => {
      sentBody = (await request.json()) as Record<string, unknown>;
      return problem(500);
    });
    client.setConfig({ fetch: globalThis.fetch });
    await createApiDataSource()
      .advanceWeeklyPlan({ profile: advanceProfile, weeklyHistory: [] })
      .catch(() => undefined);
    expect(JSON.stringify(sentBody)).not.toContain("NaN");
    expect(JSON.stringify(sentBody)).not.toContain("null");
  });
});
