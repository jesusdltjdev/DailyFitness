import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Run } from "../../../api/client";
import { RunDetailView } from "../RunDetailView";

afterEach(cleanup);

// Invented values, with positions in the middle of the ocean.
const SUMMARY: Run["summary"] = {
  run_id: "00000000-0000-0000-0000-000000000001",
  name: "Rodaje Z2 · 45 min",
  date: "2026-03-04",
  started_at: "2026-03-04T07:00:00Z",
  duration_min: 7.5,
  distance_m: 1500,
  hr_avg_bpm: 150,
  hr_max_bpm: 170,
  estimated_kcal: null,
  zone_minutes: { z2: 3, z1: 1 },
  source_device: "GARMIN",
};

const EFFICIENCY = {
  speed_m_per_min: 200,
  ef_overall: 1.33,
  ef_half1: null,
  ef_half2: null,
  pa_hr_pct: null,
  pa_hr_status: "not_applicable" as const,
};

const sample = (distance_m: number) => ({
  timer_s: distance_m * 0.3,
  distance_m,
  lat: distance_m / 1e5,
  lon: distance_m / 1e5,
  hr_bpm: 150,
});

describe("RunDetailView", () => {
  it("draws the route and the splits, and omits what was not recorded", () => {
    render(
      <RunDetailView
        run={{
          summary: SUMMARY,
          efficiency: EFFICIENCY,
          detail: {
            totals: { ascent_m: 12 },
            splits: [
              { distance_m: 1000, duration_s: 300, hr_avg_bpm: 148 },
              { distance_m: 500, duration_s: 150, hr_avg_bpm: null },
            ],
            series: [sample(0), sample(1500)],
          },
        }}
      />,
    );

    expect(screen.getByRole("img", { name: "Recorrido de la carrera" })).toBeTruthy();
    const splits = within(screen.getByRole("region", { name: "Parciales por kilómetro" }));
    expect(splits.getAllByText("5:00 /km")).toHaveLength(2);
    expect(splits.getByText("1,5")).toBeTruthy();
    expect(screen.getByText("Zonas de FC: Z1 25 % · Z2 75 %")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Potencia" })).toBeNull();
    expect(screen.queryByText("Calorías")).toBeNull();
  });

  it("explains a run without a detailed recording", () => {
    render(<RunDetailView run={{ summary: SUMMARY, efficiency: EFFICIENCY, detail: null }} />);

    expect(screen.getByText(/Sin grabación detallada/)).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
