import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type BiometricsOverview, getBiometrics } from "../../../api/client";
import { HealthView } from "../HealthView";

vi.mock("../../../api/client", () => ({ getBiometrics: vi.fn() }));

afterEach(cleanup);

// Invented values.
function overview(filled: boolean): BiometricsOverview {
  return {
    as_of: "2026-03-30",
    target_sleep_hours: 8,
    nights: Array.from({ length: 30 }, (_, index) => ({
      date: `2026-03-${String(index + 1).padStart(2, "0")}`,
      sleep_hours: filled ? 7.5 : null,
      sleep_efficiency_pct: null,
      hrv_ms: filled ? 60 : null,
      hr_rest_bpm: filled ? 50 : null,
    })),
    hrv: { hrv_status: filled ? "optimal" : "calibrating" } as BiometricsOverview["hrv"],
    trends: {
      sleep_avg_7d_hours: filled ? 7.5 : null,
      hrv_avg_7d_ms: filled ? 60 : null,
      hrv_peak_30d_ms: filled ? 72 : null,
      hrv_band_ms: filled ? [55, 66] : null,
      hr_rest_avg_30d_bpm: filled ? 50 : null,
      hr_rest_delta_bpm: filled ? -1 : null,
      hr_rest_range_30d_bpm: filled ? [47, 54] : null,
    },
    consistency: {
      active_dates: filled ? ["2026-03-02"] : [],
      sessions: filled ? 2 : 0,
      active_days_per_week: filled ? 0.2 : 0,
    },
  };
}

const respond = (data: BiometricsOverview | undefined, status = 200) =>
  vi.mocked(getBiometrics).mockResolvedValue({ data, response: { status } } as never);

const card = (name: string | RegExp) => within(screen.getByRole("region", { name }));

const renderView = () => render(<HealthView userId="demo-optimo" fitness={undefined} />);

describe("HealthView", () => {
  it("shows sleep, HRV and resting HR, then the extended analysis", async () => {
    respond(overview(true));
    renderView();

    expect(await screen.findByRole("region", { name: "Sueño · 7 días" })).toBeDefined();
    expect(card("Variabilidad (VHR)").getByText("55–66 ms")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /análisis completo/ }));
    expect(card("VHR nocturna").getByText("72 ms")).toBeDefined();
    expect(card(/Calendario de constancia/).getByText(/1 días activos/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "30 días" }));
    const chart = card("FC en reposo").getByRole("img");
    expect(chart.querySelectorAll("circle")).toHaveLength(30);
  });

  it("uses empty states for missing readings", async () => {
    respond(overview(false));
    renderView();

    expect(await screen.findByText(/Sin registros de sueño/)).toBeDefined();
    expect(card("Variabilidad (VHR)").getByText("Calibrando", { selector: "dd" })).toBeDefined();
    expect(screen.getAllByText("Sin registros en este periodo.")).toHaveLength(2);
  });

  it("explains a profile without any night", async () => {
    respond(undefined, 404);
    renderView();

    expect(await screen.findByText(/Todavía no hay noches/)).toBeDefined();
  });
});
