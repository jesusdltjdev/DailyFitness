import { describe, expect, it } from "vitest";
import { createScenarioProfile } from "../scenarios";
import type { DayPlanItem } from "../types";
import { resolveStartSessionTarget, resolveTrainingSlides } from "./briefingModel";

const base = createScenarioProfile("onboarding").week1Days[0] as DayPlanItem;
const day = (patch: Partial<DayPlanItem>): DayPlanItem => ({ ...base, ...patch });
const ctx = { isRestMode: false, hasGymRoutine: true };

describe("resolveStartSessionTarget", () => {
  it.each([
    ["run today", day({ status: "today", sessionType: "run" }), ctx, "running_pre_session"],
    ["hybrid today", day({ status: "today", sessionType: "hybrid" }), ctx, "running_pre_session"],
    ["strength with gym", day({ status: "today", sessionType: "strength" }), ctx, "live_gym"],
    [
      "strength without gym routine",
      day({ status: "today", sessionType: "strength" }),
      { ...ctx, hasGymRoutine: false },
      null,
    ],
    ["rest day", day({ status: "today", sessionType: "rest" }), ctx, null],
    ["missed", day({ status: "missed", sessionType: "run" }), ctx, null],
    [
      "reactive rest mode",
      day({ status: "today", sessionType: "run" }),
      { ...ctx, isRestMode: true },
      null,
    ],
    ["no item", null, ctx, null],
  ] as const)("%s", (_name, item, context, expected) => {
    expect(resolveStartSessionTarget(item, context)).toBe(expected);
  });
});

describe("resolveTrainingSlides", () => {
  it.each([
    ["run + gym", day({ status: "today", sessionType: "run" }), ctx, { running: true, gym: true }],
    [
      "hybrid + gym",
      day({ status: "today", sessionType: "hybrid" }),
      ctx,
      { running: true, gym: true },
    ],
    [
      "run, no gym routine",
      day({ status: "today", sessionType: "run" }),
      { ...ctx, hasGymRoutine: false },
      { running: true, gym: false },
    ],
    [
      "strength only",
      day({ status: "today", sessionType: "strength" }),
      ctx,
      { running: false, gym: true },
    ],
    ["rest day", day({ status: "today", sessionType: "rest" }), ctx, { running: true, gym: false }],
    [
      "reactive rest",
      day({ status: "today", sessionType: "run" }),
      { ...ctx, isRestMode: true },
      { running: true, gym: false },
    ],
  ] as const)("%s", (_name, item, context, expected) => {
    expect(resolveTrainingSlides(item, context)).toEqual(expected);
  });
});
