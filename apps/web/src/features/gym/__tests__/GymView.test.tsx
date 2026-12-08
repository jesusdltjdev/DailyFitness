import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { client } from "../../../api/client";
import { DEMO_NOTICE, GymView } from "../GymView";
import { localIso } from "../session";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const EXERCISE = {
  exercise_id: "dumbbell_curl",
  name: "Curl con mancuernas",
  primary_group: "brazos_core",
  secondary_groups: [],
  load_convention: "per_hand",
};

const SUMMARY = {
  effective_sets: 1,
  tonnage_kg: 250,
  fractional_sets: { brazos_core: 1 },
  records: [],
};

function stubApi() {
  const saved: unknown[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    if (request.url.endsWith("/strength-summary")) {
      return Response.json(SUMMARY);
    }
    if (request.method === "POST") {
      saved.push(await request.json());
      return new Response(null, { status: 204 });
    }
    const body = request.url.endsWith("/exercises")
      ? { exercises: [EXERCISE] }
      : request.url.endsWith("/exercise-history")
        ? { exercises: [] }
        : { sessions: [] };
    return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
  });
  client.setConfig({ fetch: globalThis.fetch });
  return saved;
}

async function logOneSet() {
  await screen.findByRole("option", { name: EXERCISE.name });
  fireEvent.change(screen.getByLabelText("Añadir ejercicio"), {
    target: { value: EXERCISE.exercise_id },
  });
  fireEvent.change(screen.getByLabelText("Peso, serie 1"), { target: { value: "12.5" } });
  fireEvent.change(screen.getByLabelText("Repeticiones, serie 1"), { target: { value: "10" } });
  fireEvent.click(screen.getByRole("button", { name: "Hecho, serie 1" }));
}

const PLAN = [
  {
    exercise_id: "dumbbell_curl" as const,
    approach_sets: 1,
    sets: 2,
    reps_min: 8,
    reps_max: 12,
    target_rpe: 8,
    rest_s: 120,
    load_kg: null,
  },
];

describe("figures of the last session", () => {
  it("writes them in Spanish and counts working sets only", async () => {
    const set = (weight_kg: number, is_warmup: boolean) => ({
      exercise_id: EXERCISE.exercise_id,
      weight_kg,
      reps: 10,
      is_warmup,
    });
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.url.endsWith("/exercises")) return Response.json({ exercises: [EXERCISE] });
      if (request.url.endsWith("/exercise-history")) {
        const last_sets = [set(37.5, false)];
        return Response.json({
          exercises: [{ exercise_id: EXERCISE.exercise_id, last_sets }],
        });
      }
      return Response.json({
        sessions: [
          {
            started_at: localIso(new Date(2026, 2, 11, 12, 0)),
            duration_min: 40,
            srpe: 6,
            hr_avg_bpm: null,
            sets: [set(5, true), set(12, false)],
          },
        ],
      });
    });
    client.setConfig({ fetch: globalThis.fetch });
    render(<GymView userId="u" isDemo={true} onSaved={() => {}} />);

    await screen.findByText(/miércoles, 11 de marzo · 40 min · 1 serie · sRPE 6/);
    await screen.findByRole("option", { name: EXERCISE.name });
    fireEvent.change(screen.getByLabelText("Añadir ejercicio"), {
      target: { value: EXERCISE.exercise_id },
    });
    expect(screen.getByText("37,5 kg × 10")).toBeTruthy();
  });
});

describe("watch sessions without effort", () => {
  it("asks for it, saves it and stops asking", async () => {
    const rated: unknown[] = [];
    const session = (srpe: number | null) => ({
      workout_id: "w-1",
      name: "Fuerza · 40 min",
      started_at: localIso(new Date(2026, 2, 11, 12, 0)),
      duration_min: 40,
      srpe,
      hr_avg_bpm: null,
      source_device: "Reloj de prueba",
      sets: [],
    });
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.url.endsWith("/exercises")) return Response.json({ exercises: [EXERCISE] });
      if (request.url.endsWith("/exercise-history")) return Response.json({ exercises: [] });
      if (request.method === "PUT") {
        rated.push([new URL(request.url).pathname, await request.json()]);
        return new Response(null, { status: 204 });
      }
      return Response.json({ sessions: [session(rated.length ? 7 : null)] });
    });
    client.setConfig({ fetch: globalThis.fetch });
    const onSaved = vi.fn();
    render(<GymView userId="u" isDemo={false} onSaved={onSaved} />);

    await screen.findByRole("region", { name: "Sesiones sin valorar" });
    expect(screen.getByText(/0 series · sin valorar/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "7" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar valoración" }));

    await screen.findByText(/0 series · sRPE 7/);
    expect(screen.queryByRole("region", { name: "Sesiones sin valorar" })).toBeNull();
    expect(rated).toEqual([["/api/v1/users/u/strength-sessions/w-1/rpe", { srpe: 7 }]]);
    expect(onSaved).toHaveBeenCalledOnce();
  });
});

describe("pre-fill from today's plan", () => {
  const gym = () => <GymView userId="u" isDemo={false} onSaved={() => {}} plan={PLAN} />;

  it("opens with the prescribed sets and empty loads", async () => {
    stubApi();
    render(gym());
    const reps = await screen.findByLabelText("Repeticiones, serie 3");
    expect((reps as HTMLInputElement).value).toBe("8");
    expect((screen.getByLabelText("Peso, serie 3") as HTMLInputElement).value).toBe("");
  });

  it("never overwrites a session in progress", async () => {
    stubApi();
    const first = render(<GymView userId="u" isDemo={false} onSaved={() => {}} />);
    await logOneSet();
    await waitFor(() => expect(localStorage.getItem("dailyfitness.gym.u")).not.toBeNull());
    first.unmount();
    render(gym());
    await screen.findByText(/Ya hay una sesión en curso/);
    expect((screen.getByLabelText("Peso, serie 1") as HTMLInputElement).value).toBe("12.5");
    expect(screen.queryByLabelText("Peso, serie 2")).toBeNull();
  });

  it("starts today's plan when the session in progress was left empty", async () => {
    stubApi();
    const first = render(<GymView userId="u" isDemo={false} onSaved={() => {}} />);
    await screen.findByRole("option", { name: EXERCISE.name });
    fireEvent.change(screen.getByLabelText("Añadir ejercicio"), {
      target: { value: EXERCISE.exercise_id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
    first.unmount();

    render(gym());

    expect(await screen.findByLabelText("Repeticiones, serie 3")).toBeDefined();
    expect(screen.queryByText(/Ya hay una sesión en curso/)).toBeNull();
  });
});

const finishButton = () =>
  screen.getByRole("button", { name: "Finalizar sesión" }) as HTMLButtonElement;

describe("GymView", () => {
  it("saves the completed sets with numbers and catalog ids only", async () => {
    const saved = stubApi();
    const onSaved = vi.fn();
    render(<GymView userId="personal-garmin" isDemo={false} onSaved={onSaved} />);
    await logOneSet();
    // Both dumbbells count.
    expect(screen.getByText(/1 serie · 250 kg/)).toBeDefined();

    fireEvent.click(finishButton());
    fireEvent.click(await screen.findByRole("button", { name: "Guardar sesión" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(saved).toMatchObject([
      {
        srpe: 7,
        duration_min: 1,
        sets: [{ exercise_id: "dumbbell_curl", weight_kg: 12.5, reps: 10, is_warmup: false }],
      },
    ]);
    expect(localStorage.length).toBe(0);
  });

  it("restores the session in progress after a reload", async () => {
    stubApi();
    const view = <GymView userId="personal-garmin" isDemo={false} onSaved={vi.fn()} />;
    const first = render(view);
    await logOneSet();
    first.unmount();

    render(view);

    expect(await screen.findByText(/1 serie · 250 kg/)).toBeDefined();
  });

  it("never saves on a demo profile", async () => {
    stubApi();
    render(<GymView userId="demo-optimo" isDemo onSaved={vi.fn()} />);
    await logOneSet();

    expect(screen.getByText(DEMO_NOTICE)).toBeDefined();
    fireEvent.click(finishButton());
    const save = await screen.findByRole("button", { name: "Guardar sesión" });
    expect((save as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps the local day in the timestamp", () => {
    const date = new Date(2026, 0, 5, 0, 30);

    expect(localIso(date).slice(0, 19)).toBe("2026-01-05T00:30:00");
    expect(new Date(localIso(date)).getTime()).toBe(date.getTime());
  });
});
