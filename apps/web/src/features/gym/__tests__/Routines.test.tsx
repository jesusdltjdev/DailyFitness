import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  client,
  type ExerciseInfo,
  type Routine,
  type RoutineRequest,
  type RoutineStart,
  type RoutineSuggestions,
} from "../../../api/client";
import { GymView } from "../GymView";
import {
  buildSuggestedExercise,
  emptyRoutineDraft,
  previewAutoBaseName,
  validateRoutineDraft,
  validateRoutineSet,
} from "../routines/model";
import { DEMO_ROUTINES_NOTICE } from "../routines/RoutinesPanel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const CATALOG: ExerciseInfo[] = [
  {
    exercise_id: "bench_press",
    name: "Press de banca con barra",
    primary_group: "pecho_hombro",
    secondary_groups: ["brazos_core"],
    load_convention: "total_load",
  },
  {
    exercise_id: "barbell_row",
    name: "Remo con barra",
    primary_group: "espalda",
    secondary_groups: ["brazos_core"],
    load_convention: "total_load",
  },
  {
    exercise_id: "back_squat",
    name: "Sentadilla trasera",
    primary_group: "pierna",
    secondary_groups: [],
    load_convention: "total_load",
  },
];

const SUGGESTIONS: RoutineSuggestions = {
  strength_level: "intermediate",
  suggestions: [
    {
      exercise_id: "bench_press",
      sets: 3,
      reps_min: 8,
      reps_max: 10,
      target_rpe: 8,
      rest_s: 120,
    },
    {
      exercise_id: "barbell_row",
      sets: 3,
      reps_min: 10,
      reps_max: 12,
      target_rpe: 7,
      rest_s: 90,
    },
    {
      exercise_id: "back_squat",
      sets: 4,
      reps_min: 6,
      reps_max: 8,
      target_rpe: 8,
      rest_s: 180,
    },
  ],
};

const ROUTINE_A: Routine = {
  routine_id: "r-1",
  name: "Pecho y hombro · A",
  fixed_name: null,
  exercises: [
    {
      exercise_id: "bench_press",
      sets: [
        { weight_kg: 60, reps: 8, target_rpe: 8, rest_s: 120 },
        { weight_kg: 65, reps: 6, target_rpe: 9, rest_s: 150 },
      ],
    },
  ],
};

const ROUTINE_B: Routine = {
  routine_id: "r-2",
  name: "Pierna",
  fixed_name: "Pierna",
  exercises: [
    {
      exercise_id: "back_squat",
      sets: [{ weight_kg: 80, reps: 6, target_rpe: 8, rest_s: 180 }],
    },
  ],
};

const SUMMARY = {
  effective_sets: 2,
  tonnage_kg: 870,
  fractional_sets: { pecho_hombro: 2 },
  records: [],
};

function stubRoutineApi(options?: {
  initialRoutines?: Routine[];
  veto?: { against_advice: boolean; warning_reason: string | null };
}) {
  let routines = [...(options?.initialRoutines ?? [ROUTINE_A, ROUTINE_B])];
  const created: RoutineRequest[] = [];
  const reordered: string[][] = [];
  const deleted: string[] = [];
  const loggedSessions: unknown[] = [];

  vi.stubGlobal("fetch", async (request: Request) => {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname.endsWith("/exercises")) {
      return Response.json({ exercises: CATALOG });
    }
    if (pathname.endsWith("/exercise-history")) {
      return Response.json({ exercises: [] });
    }
    if (pathname.endsWith("/strength-sessions") && request.method === "GET") {
      return Response.json({ sessions: [] });
    }
    if (pathname.endsWith("/strength-summary") && request.method === "POST") {
      return Response.json(SUMMARY);
    }
    if (pathname.endsWith("/strength-sessions") && request.method === "POST") {
      loggedSessions.push(await request.json());
      return new Response(null, { status: 204 });
    }
    if (pathname.endsWith("/routine-suggestions")) {
      return Response.json(SUGGESTIONS);
    }
    if (pathname.endsWith("/routines") && request.method === "GET") {
      return Response.json({ routines });
    }
    if (pathname.endsWith("/routines") && request.method === "POST") {
      const body = (await request.json()) as RoutineRequest;
      created.push(body);
      const added: Routine = {
        routine_id: `r-${routines.length + 1}`,
        name: body.fixed_name ?? "Pecho y hombro · B",
        fixed_name: body.fixed_name ?? null,
        exercises: body.exercises,
      };
      routines = [...routines, added];
      return Response.json(added, { status: 201 });
    }
    if (pathname.endsWith("/routine-order") && request.method === "PUT") {
      const body = (await request.json()) as { routine_ids: string[] };
      reordered.push(body.routine_ids);
      routines = body.routine_ids
        .map((id) => routines.find((r) => r.routine_id === id))
        .filter((r): r is Routine => r !== undefined);
      return Response.json({ routines });
    }
    if (pathname.includes("/routines/") && pathname.endsWith("/start")) {
      const parts = pathname.split("/");
      const routineId = parts[parts.length - 2];
      const routine = routines.find((r) => r.routine_id === routineId) ?? routines[0] ?? ROUTINE_A;
      const payload: RoutineStart = {
        routine,
        against_advice: options?.veto?.against_advice ?? false,
        warning_reason: options?.veto?.warning_reason ?? null,
        safety_flags: options?.veto?.against_advice ? ["VETO_Z4_Z5"] : [],
      };
      return Response.json(payload);
    }
    if (pathname.includes("/routines/") && request.method === "DELETE") {
      const routineId = pathname.split("/").at(-1) ?? "";
      deleted.push(routineId);
      routines = routines.filter((r) => r.routine_id !== routineId);
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 404 });
  });

  client.setConfig({ fetch: globalThis.fetch });
  return { created, reordered, deleted, loggedSessions };
}

describe("routine validation model", () => {
  it("enforces closed numeric ranges for weight (0-500 step 0.5) and reps (1-50)", () => {
    expect(
      validateRoutineSet({
        key: "1",
        weight: "62.5",
        reps: "8",
        targetRpe: 8,
        restS: 120,
      }).error,
    ).toBeNull();

    expect(
      validateRoutineSet({
        key: "2",
        weight: "62.3",
        reps: "8",
        targetRpe: null,
        restS: null,
      }).error,
    ).toMatch(/pasos de 0,5/);

    expect(
      validateRoutineSet({
        key: "3",
        weight: "505",
        reps: "8",
        targetRpe: null,
        restS: null,
      }).error,
    ).toMatch(/0 y 500/);

    expect(
      validateRoutineSet({
        key: "4",
        weight: "40",
        reps: "0",
        targetRpe: null,
        restS: null,
      }).error,
    ).toMatch(/1 y 50/);

    expect(
      validateRoutineSet({
        key: "5",
        weight: "40",
        reps: "51",
        targetRpe: null,
        restS: null,
      }).error,
    ).toMatch(/1 y 50/);
  });

  it("rejects empty routines and computes deterministic auto names", () => {
    const empty = validateRoutineDraft(emptyRoutineDraft());
    expect(empty.payload).toBeNull();
    expect(empty.errors[0]).toMatch(/al menos 1 ejercicio/);

    const upper = [
      buildSuggestedExercise("bench_press", SUGGESTIONS.suggestions[0]),
      buildSuggestedExercise("barbell_row", SUGGESTIONS.suggestions[1]),
    ];
    expect(previewAutoBaseName(upper, CATALOG)).toBe("Pecho y hombro + Espalda");

    const fullBody = [...upper, buildSuggestedExercise("back_squat", SUGGESTIONS.suggestions[2])];
    expect(previewAutoBaseName(fullBody, CATALOG)).toBe("Cuerpo completo");
  });
});

describe("Mis rutinas (personal profile)", () => {
  it("pre-fills suggestions, validates closed ranges, uses zero free-text inputs and saves", async () => {
    const { created } = stubRoutineApi({ initialRoutines: [] });
    render(<GymView userId="personal-garmin" isDemo={false} onSaved={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Mis rutinas" }));
    fireEvent.click(await screen.findByRole("button", { name: "+ Nueva rutina" }));

    // Zero free-text inputs anywhere in the editor (RF-05).
    expect(
      document.querySelectorAll('input[type="text"], input[type="search"], textarea'),
    ).toHaveLength(0);

    // Submitting with 0 exercises shows validation error.
    fireEvent.click(screen.getByRole("button", { name: "Guardar rutina" }));
    expect(screen.getByRole("alert").textContent).toMatch(/al menos 1 ejercicio/);

    // Pick exercise -> pre-filled from /routine-suggestions (3 sets x 8 reps, RPE 8, 120 s).
    fireEvent.change(screen.getByLabelText("Añadir ejercicio a la rutina"), {
      target: { value: "bench_press" },
    });
    const reps1 = screen.getByLabelText(
      "Repeticiones, Press de banca con barra, serie 1",
    ) as HTMLInputElement;
    expect(reps1.value).toBe("8");
    const rpe1 = screen.getByLabelText(
      "RPE objetivo, Press de banca con barra, serie 1",
    ) as HTMLSelectElement;
    expect(rpe1.value).toBe("8");
    const rest1 = screen.getByLabelText(
      "Descanso, Press de banca con barra, serie 1",
    ) as HTMLSelectElement;
    expect(rest1.value).toBe("120");

    // Out-of-range weight triggers inline validation and blocks submit.
    const weight1 = screen.getByLabelText(
      "Peso (kg), Press de banca con barra, serie 1",
    ) as HTMLInputElement;
    fireEvent.change(weight1, { target: { value: "501" } });
    expect(screen.getByText(/0 y 500 kg/)).toBeTruthy();

    // Fix with valid value, use stepper (+0.5 kg), add and remove a set, choose fixed name.
    fireEvent.change(weight1, { target: { value: "60" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Sumar 0,5 kg, Press de banca con barra, serie 1" }),
    );
    expect(weight1.value).toBe("60.5");

    fireEvent.click(screen.getByRole("button", { name: "+ Añadir serie" }));
    expect(screen.getByText("4 / 6 series")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Quitar serie 4 de Press de banca con barra" }),
    );
    expect(screen.getByText("3 / 6 series")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Nombre de la rutina"), {
      target: { value: "Empuje" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar rutina" }));

    await waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]).toMatchObject({
      fixed_name: "Empuje",
      exercises: [
        {
          exercise_id: "bench_press",
          sets: [
            { weight_kg: 60.5, reps: 8, target_rpe: 8, rest_s: 120 },
            { weight_kg: 0, reps: 8, target_rpe: 8, rest_s: 120 },
            { weight_kg: 0, reps: 8, target_rpe: 8, rest_s: 120 },
          ],
        },
      ],
    });
  });

  it("reorders routines via up/down buttons and deletes after confirmation", async () => {
    const { reordered, deleted } = stubRoutineApi();
    render(<GymView userId="personal-garmin" isDemo={false} onSaved={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Mis rutinas" }));
    await screen.findByText("Pecho y hombro · A");

    fireEvent.click(screen.getByRole("button", { name: "Bajar Pecho y hombro · A" }));
    await waitFor(() => expect(reordered).toEqual([["r-2", "r-1"]]));

    fireEvent.click(screen.getByRole("button", { name: "Eliminar Pierna" }));
    const dialog = screen.getByRole("dialog", { name: "¿Eliminar rutina?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Eliminar rutina" }));

    await waitFor(() => expect(deleted).toEqual(["r-2"]));
    expect(screen.queryByRole("heading", { name: "Pierna" })).toBeNull();
  });

  it("shows the red rest-veto dialog on veto days and sends from_routine: true when confirmed", async () => {
    const reason =
      "Hoy tus métricas de recuperación o de carga aconsejan no entrenar fuerza. Puedes hacerlo igualmente: la sesión quedará marcada como hecha en contra del consejo.";
    const { loggedSessions } = stubRoutineApi({
      veto: { against_advice: true, warning_reason: reason },
    });
    const onSaved = vi.fn();
    render(<GymView userId="personal-garmin" isDemo={false} onSaved={onSaved} />);

    fireEvent.click(screen.getByRole("button", { name: "Mis rutinas" }));
    await screen.findByText("Pecho y hombro · A");

    const firstCard = screen.getByRole("heading", { name: "Pecho y hombro · A" }).closest("li");
    fireEvent.click(
      within(firstCard as HTMLElement).getByRole("button", { name: "Empezar rutina" }),
    );

    const alertDialog = await screen.findByRole("alertdialog");
    expect(within(alertDialog).getByText(/Hoy tu recuperación aconseja descansar/)).toBeTruthy();
    expect(within(alertDialog).getByText(reason)).toBeTruthy();

    // Canceling stays on Mis rutinas without starting.
    fireEvent.click(within(alertDialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("region", { name: "Mis rutinas" })).toBeTruthy();

    // Confirming opens Gimnasio en vivo with routine pre-loaded and logs with from_routine: true.
    fireEvent.click(
      within(firstCard as HTMLElement).getByRole("button", { name: "Empezar rutina" }),
    );
    const confirmDialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(confirmDialog).getByRole("button", { name: "Continuar igualmente" }));

    const weight1 = (await screen.findByLabelText("Peso, serie 1")) as HTMLInputElement;
    expect(weight1.value).toBe("60");
    expect((screen.getByLabelText("Repeticiones, serie 1") as HTMLInputElement).value).toBe("8");
    expect(screen.getByText("Hecho contra la recomendación")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hecho, serie 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Finalizar sesión" }));
    fireEvent.click(await screen.findByRole("button", { name: "Guardar sesión" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(loggedSessions).toMatchObject([
      {
        from_routine: true,
        sets: [{ exercise_id: "bench_press", weight_kg: 60, reps: 8, is_warmup: false }],
      },
    ]);
  });
});

describe("Mis rutinas (demo read-only)", () => {
  it("lists and starts example routines while hiding all create, edit, reorder and delete controls", async () => {
    stubRoutineApi();
    render(<GymView userId="demo-optimo" isDemo={true} onSaved={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Mis rutinas" }));
    await screen.findByText("Pecho y hombro · A");

    expect(screen.getByText(DEMO_ROUTINES_NOTICE)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "+ Nueva rutina" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Editar / })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Subir / })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Bajar / })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Eliminar / })).toBeNull();

    // Starting works as a stateless preview in Gimnasio en vivo.
    const startButtons = screen.getAllByRole("button", { name: "Empezar rutina" });
    fireEvent.click(startButtons[0] as HTMLElement);

    const weight1 = (await screen.findByLabelText("Peso, serie 1")) as HTMLInputElement;
    expect(weight1.value).toBe("60");
  });
});
