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
