import { describe, expect, it } from "vitest";
import type { ExerciseInfo } from "../../../api/client";
import { newExercise, replaceExercise, restsAfter, supersetLabels } from "../draft";

const info = (id: string): ExerciseInfo => ({
  exercise_id: id,
  name: id,
  primary_group: "pierna",
  secondary_groups: [],
  load_convention: "total_load",
});

describe("draft", () => {
  it("keeps done sets on their exercise when it is replaced", () => {
    const squat = newExercise(info("back_squat"), []);
    squat.sets = [...squat.sets, ...newExercise(info("back_squat"), []).sets];
    squat.sets[0] = { ...squat.sets[0], isDone: true } as (typeof squat.sets)[number];

    const result = replaceExercise([squat], squat.key, info("leg_press"), []);

    expect(result.map((e) => [e.info.exercise_id, e.sets.length])).toEqual([
      ["back_squat", 1],
      ["leg_press", 1],
    ]);
  });

  it("rests only after the last exercise of a superset", () => {
    const first = newExercise(info("a"), []);
    const second = { ...newExercise(info("b"), []), inSuperset: true };

    expect(restsAfter([first, second], first.key)).toBe(0);
    expect(restsAfter([first, second], second.key)).toBe(90);
    expect([...supersetLabels([first, second]).values()]).toEqual(["Superserie A", "Superserie A"]);
  });
});
