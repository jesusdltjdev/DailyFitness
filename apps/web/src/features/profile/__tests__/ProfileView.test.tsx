import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { client } from "../../../api/client";
import { DemoNotice } from "../../../components/DemoNotice";
import { ProfileView } from "../ProfileView";
import { type GarminSync, useGarminSync } from "../useGarminSync";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

// Invented values.
const PROFILE = {
  user_id: "demo-optimo",
  display_label: "Óptimo",
  is_demo: true,
  age_years: 33,
  sex: "female",
  weight_kg: 61.5,
  height_cm: 168,
  target_sleep_hours: 8,
  protein_g_per_kg: 1.8,
  goal_delta_kcal: 0,
  neat_factor: 1.3,
  hr_max: 180,
  hr_rest: 50,
  preferred_hrv_metric: "rmssd",
  hrv_metric_locked: true,
  last_data_date: "2026-01-10",
  runner_level: "experienced",
  hr_zones: {
    method: "karvonen_hrr",
    hr_max_used: 180,
    hr_max_source: "observed",
    hr_rest_used: 50,
    zones: [{ zone: "Z1", min_bpm: 115, max_bpm: 128 }],
  },
};
const PERSONAL = { ...PROFILE, user_id: "personal-garmin", is_demo: false };
const LEVELS = {
  running: {
    level: "experienced",
    origin: "manual",
    changed_on: "2026-12-01",
    previous_level: null,
    can_undo: false,
  },
  strength: {
    level: "experienced",
    origin: "manual",
    changed_on: "2026-12-01",
    previous_level: null,
    can_undo: false,
  },
};
const UNSET_LEVELS = {
  running: { ...LEVELS.running, origin: null, changed_on: null },
  strength: { ...LEVELS.strength, origin: null, changed_on: null },
};

const stub = (handler: (url: string) => [number, unknown]) => {
  vi.stubGlobal("fetch", async (request: Request) => {
    const [status, body] = handler(request.url);
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  client.setConfig({ fetch: globalThis.fetch });
};

const IDLE: GarminSync = { state: { status: "idle" }, run: async () => {} };

function Harness({ onSynced }: { onSynced: () => void }) {
  return <ProfileView userId="personal-garmin" sync={useGarminSync(onSynced)} />;
}

describe("ProfileView (PC_12)", () => {
  it("shows a read-only demo profile with API zones, read-only levels, and no sync action", async () => {
    stub((url) => (url.endsWith("/levels") ? [200, LEVELS] : [200, PROFILE]));
    render(<ProfileView userId="demo-optimo" sync={IDLE} />);

    expect(await screen.findByText("115 – 128 lpm")).toBeDefined();
    expect(screen.getAllByText("Demo · solo lectura").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole("button", { name: "Sincronizar Garmin" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Editar datos" })).toBeNull();
    const levelCard = screen.getByRole("region", { name: "Nivel" });
    expect(levelCard.querySelectorAll("button")).toHaveLength(0);
  });

  it("edits the personal profile and shows the recalculated zones", async () => {
    const onProfileSaved = vi.fn();
    let sent: unknown;
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.url.endsWith("/levels")) {
        return new Response(JSON.stringify(LEVELS), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      const isSave = request.method === "PUT";
      if (isSave) sent = await request.json();
      const zones = [{ zone: "Z1", min_bpm: 119, max_bpm: 133 }];
      return new Response(
        JSON.stringify(
          isSave
            ? { ...PERSONAL, hr_max: 188, hr_zones: { ...PROFILE.hr_zones, zones } }
            : PERSONAL,
        ),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    client.setConfig({ fetch: globalThis.fetch });
    render(<ProfileView userId="personal-garmin" sync={IDLE} onProfileSaved={onProfileSaved} />);

    fireEvent.click(await screen.findByRole("button", { name: "Editar datos" }));
    // The metric is fixed once nights carry it, and 2,4 g/kg needs a deficit.
    expect((screen.getByLabelText(/^Métrica de VHR/) as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText(/^Proteína/) as HTMLInputElement).max).toBe("2.2");
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.change(screen.getByLabelText(/^FC máxima/), { target: { value: "188" } });
    fireEvent.submit(screen.getByRole("form", { name: "Editar datos del perfil" }));

    expect(await screen.findByText("119 – 133 lpm")).toBeDefined();
    expect(onProfileSaved).toHaveBeenCalledOnce();
    expect(sent).toMatchObject({ hr_max: 188, weight_kg: 61.5, preferred_hrv_metric: "rmssd" });
  });

  it("blocks a personal profile until first-use levels are answered", async () => {
    stub((url) => (url.endsWith("/levels") ? [200, UNSET_LEVELS] : [200, PERSONAL]));
    render(<ProfileView userId="personal-garmin" sync={IDLE} />);

    expect(await screen.findByText("Elige tu nivel inicial")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Sincronizar Garmin" })).toBeNull();
    expect(
      (screen.getByRole("button", { name: "Guardar niveles" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("syncs Garmin for the personal profile and summarises the result", async () => {
    const onSynced = vi.fn();
    stub((url) => {
      if (url.endsWith("/garmin/sync")) {
        return [
          200,
          {
            from_date: "2026-01-01",
            to_date: "2026-01-14",
            biometric_days_upserted: 12,
            biometric_days_without_data: 2,
            workouts_upserted: 3,
            workouts_skipped: { without_rpe: 1 },
            hr_max_updated: false,
          },
        ];
      }
      return url.endsWith("/levels") ? [200, LEVELS] : [200, PERSONAL];
    });
    render(<Harness onSynced={onSynced} />);

    fireEvent.click(await screen.findByRole("button", { name: "Sincronizar Garmin" }));
    expect(screen.getByRole("progressbar")).toBeDefined();
    expect(await screen.findByText(/Sesiones guardadas: 3/)).toBeDefined();
    expect(screen.getByText(/sin esfuerzo percibido anotado\): 1/)).toBeDefined();
    expect(onSynced).toHaveBeenCalledOnce();
  });

  it("explains a failed sync", async () => {
    stub((url) => {
      if (url.endsWith("/garmin/sync")) return [503, { detail: "GARMIN_NOT_CONFIGURED" }];
      return url.endsWith("/levels") ? [200, LEVELS] : [200, PERSONAL];
    });
    render(<Harness onSynced={vi.fn()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Sincronizar Garmin" }));
    expect(await screen.findByText(/Falta la clave de Garmin/)).toBeDefined();
  });

  it("offers a retry when the profile cannot be loaded", async () => {
    let status = 503;
    stub((url) => [
      status,
      status === 200
        ? url.endsWith("/levels")
          ? LEVELS
          : PROFILE
        : { detail: "DATABASE_UNAVAILABLE" },
    ]);
    render(<ProfileView userId="demo-optimo" sync={IDLE} />);

    const retry = await screen.findByRole("button", { name: "Reintentar" });
    status = 200;
    fireEvent.click(retry);
    expect(await screen.findByText("115 – 128 lpm")).toBeDefined();
  });
});

describe("DemoNotice (PC_13)", () => {
  it("states the AI and non-medical boundaries once", () => {
    const first = render(<DemoNotice />);
    expect(screen.getByText(/genera una inteligencia artificial/)).toBeDefined();
    expect(screen.getByText(/no sustituye a un profesional sanitario/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Entendido" }));
    first.unmount();

    render(<DemoNotice />);
    expect(screen.queryByRole("button", { name: "Entendido" })).toBeNull();
  });
});
