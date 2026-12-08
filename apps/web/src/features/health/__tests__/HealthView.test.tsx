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
    short_sleep_hours: 5,
    nights: Array.from({ length: 30 }, (_, index) => ({
      date: `2026-03-${String(index + 1).padStart(2, "0")}`,
      sleep_hours: filled ? 7.5 : null,
      sleep_band: filled ? "amber" : null,
      sleep_efficiency_pct: null,
      hrv_ms: filled ? 60 : null,
      hr_rest_bpm: filled ? 50 : null,
      sleep_score: filled ? 81 : null,
      sleep_deep_min: filled ? 90 : null,
      sleep_start_local: filled ? "2026-03-01T23:05:00" : null,
      sleep_end_local: filled ? "2026-03-02T06:50:00" : null,
      sleep_spo2_pct: filled ? 96 : null,
      steps: filled ? 8000 : null,
      step_goal: filled ? 10000 : null,
      fitness_age: filled ? 27 : null,
    })),
    hrv: { hrv_status: filled ? "optimal" : "calibrating" } as BiometricsOverview["hrv"],
    trends: {
      sleep_avg_7d_hours: filled ? 7.5 : null,
      hrv_avg_7d_ms: filled ? 60 : null,
      hrv_peak_30d_ms: filled ? 72 : null,
      hrv_band_ms: filled ? [55, 66] : null,
      hr_rest_avg_30d_bpm: filled ? 50 : null,
      hr_rest_delta_bpm: filled ? -1 : null,
      hr_rest_band: filled ? "green" : null,
      hr_rest_range_30d_bpm: filled ? [47, 54] : null,
      steps_total_7d: filled ? 56000 : null,
      steps_avg_7d: filled ? 8000 : null,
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
    expect(screen.queryByText(/Poco fiable/)).toBeNull();

    expect(card("Sueño · 7 días").getByText("Puntuación 81/100")).toBeDefined();
    expect(card("Sueño · 7 días").getByText(/23:05 – 06:50/)).toBeDefined();
    expect(card("Pasos diarios").getByText("80 %")).toBeDefined();
    expect(card("Constantes nocturnas").getByText("96 %")).toBeDefined();
    expect(card("Edad Fitness").getByText("27")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /análisis completo/ }));
    expect(card("VHR nocturna").getByText("72 ms")).toBeDefined();
    expect(card(/Calendario de constancia/).getByText(/1 días activos/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "30 días" }));
    const chart = card("FC en reposo").getByRole("img");
    expect(chart.querySelectorAll("circle")).toHaveLength(30);
  });

  it("warns next to the HRV value when the week has too few readings", async () => {
    const data = overview(true);
    respond({ ...data, hrv: { ...data.hrv, low_confidence: true } });
    renderView();

    await screen.findByRole("region", { name: "Variabilidad (VHR)" });
    expect(card("Variabilidad (VHR)").getByText(/Poco fiable: menos de 4 noches/)).toBeDefined();
  });

  it("writes the range of each reading next to its colour", async () => {
    const data = overview(true);
    const night = data.nights.at(-1);
    if (night) night.sleep_hours = 6;
    respond(data);
    renderView();

    const sleep = within(await screen.findByRole("region", { name: "Sueño · 7 días" }));
    expect(sleep.getByText("Ámbar · Por debajo de tu objetivo")).toBeDefined();
    expect(sleep.getByRole("img").getAttribute("aria-label")).toContain(
      "6h 00m, por debajo de tu objetivo",
    );
    expect(sleep.getByText(/Rojo: menos de 5h 00m/)).toBeDefined();
    expect(card("Variabilidad (VHR)").getByText("Verde · Equilibrado")).toBeDefined();
    expect(card("FC en reposo · 7 días").getByText("Verde · En tu rango habitual")).toBeDefined();
  });

  it("uses empty states for missing readings", async () => {
    respond(overview(false));
    renderView();

    expect(await screen.findByText(/Sin registros de sueño/)).toBeDefined();
    expect(screen.getByText(/Sin registros de pasos/)).toBeDefined();
    expect(screen.getByText(/Sin constantes registradas/)).toBeDefined();
    expect(screen.getByText(/no ha enviado la edad fitness/)).toBeDefined();
    expect(card("Variabilidad (VHR)").getByText("Calibrando", { selector: "dd" })).toBeDefined();
    expect(screen.getAllByText("Sin registros en este periodo.")).toHaveLength(2);
  });

  it("explains a profile without any night", async () => {
    respond(undefined, 404);
    renderView();

    expect(await screen.findByText(/Todavía no hay noches/)).toBeDefined();
  });
});
