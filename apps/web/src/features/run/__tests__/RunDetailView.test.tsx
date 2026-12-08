import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearRunInterval, getRun, listRuns, type Run, setRunInterval } from "../../../api/client";
import {
  buildTileMapLayout,
  MAX_ZOOM,
  OSM_ATTRIBUTION,
  OSM_COPYRIGHT_URL,
  OSM_TILE_ORIGIN,
} from "../osmTiles";
import { RunDetailView } from "../RunDetailView";
import { RunView } from "../RunView";

vi.mock("../../../api/client", () => ({
  listRuns: vi.fn(),
  getRun: vi.fn(),
  setRunInterval: vi.fn(),
  clearRunInterval: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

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

const MARK = { is_interval: false, interval_origin: "auto" as const, gap_s_per_km: null };

const RUN_WITH_GPS: Run = {
  ...MARK,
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
};

function mockRunApi(run: Run) {
  vi.mocked(listRuns).mockResolvedValue({
    data: { runs: [run.summary] },
  } as Awaited<ReturnType<typeof listRuns>>);
  vi.mocked(getRun).mockResolvedValue({
    data: run,
  } as Awaited<ReturnType<typeof getRun>>);
}

describe("RunDetailView", () => {
  it("draws the route locally by default with no tile URLs, and omits what was not recorded", () => {
    const { container } = render(<RunDetailView run={RUN_WITH_GPS} />);

    expect(screen.getByRole("img", { name: "Recorrido de la carrera" })).toBeTruthy();
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.innerHTML).not.toContain(OSM_TILE_ORIGIN);
    expect(screen.queryByRole("link", { name: /OpenStreetMap/ })).toBeNull();

    const splits = within(screen.getByRole("region", { name: "Parciales por kilómetro" }));
    expect(splits.getAllByText("5:00 /km")).toHaveLength(2);
    expect(splits.getByText("1,5")).toBeTruthy();
    expect(screen.getByText("Zonas de FC: Z1 25 % · Z2 75 %")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Potencia" })).toBeNull();
    expect(screen.queryByText("Calorías")).toBeNull();
  });

  it("explains a run without a detailed recording", () => {
    render(
      <RunDetailView run={{ summary: SUMMARY, efficiency: EFFICIENCY, detail: null, ...MARK }} />,
    );

    expect(screen.getByText(/Sin grabación detallada/)).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("grade-adjusted pace", () => {
  it("is shown next to the pace as an estimate", () => {
    render(<RunDetailView run={{ ...RUN_WITH_GPS, gap_s_per_km: 285 }} />);

    const label = screen.getByText("Ritmo ajustado por desnivel");
    expect(label.nextElementSibling?.textContent).toBe("4:45 /km");
    expect(screen.getByText(/es una estimación/)).toBeTruthy();
  });

  it("is hidden without elevation data", () => {
    render(<RunDetailView run={RUN_WITH_GPS} />);

    expect(screen.queryByText(/ajustado por desnivel/)).toBeNull();
  });
});

describe("RunView interval switch", () => {
  const saved = (ok: boolean) =>
    ({ response: { ok } }) as Awaited<ReturnType<typeof setRunInterval>>;
  const marked: Run = {
    ...RUN_WITH_GPS,
    summary: { ...SUMMARY, name: "Series · 45 min" },
    is_interval: true,
    interval_origin: "manual",
  };
  const path = { user_id: "personal-garmin", run_id: SUMMARY.run_id };
  const findSwitch = () => screen.findByRole("switch", { name: "Series / intervalos" });

  it("saves a hand-made mark and reloads the run and the list", async () => {
    mockRunApi(RUN_WITH_GPS);
    vi.mocked(setRunInterval).mockResolvedValue(saved(true));
    render(<RunView userId="personal-garmin" />);

    const toggle = await findSwitch();
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Detectado automáticamente")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Volver a automático" })).toBeNull();
    mockRunApi(marked);
    fireEvent.click(toggle);

    expect(await screen.findByText("Marcado a mano")).toBeTruthy();
    expect(setRunInterval).toHaveBeenCalledWith({ path, body: { is_interval: true } });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("heading", { name: "Series · 45 min" })).toBeTruthy();
    expect(listRuns).toHaveBeenCalledTimes(2);
  });

  it("goes back to the automatic result from a manual mark", async () => {
    mockRunApi(marked);
    vi.mocked(clearRunInterval).mockResolvedValue(saved(true));
    render(<RunView userId="personal-garmin" />);

    const back = await screen.findByRole("button", { name: "Volver a automático" });
    mockRunApi(RUN_WITH_GPS);
    fireEvent.click(back);

    expect(await screen.findByText("Detectado automáticamente")).toBeTruthy();
    expect(clearRunInterval).toHaveBeenCalledWith({ path });
    expect((await findSwitch()).getAttribute("aria-checked")).toBe("false");
  });

  it.each([
    ["a rejected save", () => Promise.resolve(saved(false))],
    ["a network failure", () => Promise.reject(new Error("offline"))],
  ])("reverts the switch and explains %s", async (_case, answer) => {
    mockRunApi(RUN_WITH_GPS);
    vi.mocked(setRunInterval).mockImplementation(answer as unknown as typeof setRunInterval);
    render(<RunView userId="personal-garmin" />);

    const toggle = await findSwitch();
    fireEvent.click(toggle);

    expect((await screen.findByRole("alert")).textContent).toContain("No se pudo guardar");
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("false"));
    expect(listRuns).toHaveBeenCalledTimes(1);
  });

  it("is hidden on demo profiles", async () => {
    mockRunApi(marked);
    render(<RunView userId="demo-optimo" isDemo />);

    await screen.findByRole("heading", { name: "Series · 45 min" });
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("button", { name: "Volver a automático" })).toBeNull();
  });
});

describe("RunView street map privacy boundary", () => {
  it("renders OSM raster tiles and attribution under demo-optimo routes", async () => {
    mockRunApi(RUN_WITH_GPS);
    const { container } = render(<RunView userId="demo-optimo" isDemo />);

    const mapSvg = await screen.findByRole("img", {
      name: "Recorrido de la carrera sobre mapa de calles",
    });
    expect(mapSvg).toBeTruthy();

    const tileImages = Array.from(container.querySelectorAll("img"));
    expect(tileImages.length).toBeGreaterThanOrEqual(4);
    expect(tileImages.length).toBeLessThanOrEqual(9);
    for (const img of tileImages) {
      expect(img.getAttribute("src")).toMatch(
        /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/,
      );
      expect(img.getAttribute("alt")).toBe("");
    }
    // Decorative tile layer is hidden from assistive technologies.
    expect(tileImages[0]?.parentElement?.getAttribute("aria-hidden")).toBe("true");

    const attribution = screen.getByRole("link", { name: new RegExp(OSM_ATTRIBUTION) });
    expect(attribution.getAttribute("href")).toBe(OSM_COPYRIGHT_URL);
    expect(attribution.getAttribute("rel")).toContain("noopener");
    expect(attribution.textContent).toContain("se abre en una pestaña nueva");
  });

  it("never renders any tile URL for personal-garmin runs (local drawing only)", async () => {
    mockRunApi(RUN_WITH_GPS);
    const { container } = render(<RunView userId="personal-garmin" isDemo={false} />);

    expect(await screen.findByRole("img", { name: "Recorrido de la carrera" })).toBeTruthy();
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.innerHTML).not.toContain("tile.openstreetmap.org");
    expect(container.innerHTML).not.toContain("openstreetmap.org");
    expect(screen.queryByRole("link", { name: /OpenStreetMap/ })).toBeNull();
  });

  it("enforces defense in depth: personal-garmin never loads tiles even if isDemo is true", async () => {
    mockRunApi(RUN_WITH_GPS);
    const { container } = render(<RunView userId="personal-garmin" isDemo />);

    expect(await screen.findByRole("img", { name: "Recorrido de la carrera" })).toBeTruthy();
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.innerHTML).not.toContain("tile.openstreetmap.org");
  });
});

describe("buildTileMapLayout (OSM tile usage policy)", () => {
  it("caps zoom at MAX_ZOOM and requests only the visible viewport tiles", () => {
    // Tiny invented route near (0, 0): would otherwise zoom in past MAX_ZOOM.
    const layout = buildTileMapLayout(
      [
        { lat: 0.0001, lon: 0.0001 },
        { lat: 0.0002, lon: 0.0002 },
      ],
      { width: 520, height: 290, margin: 24 },
    );

    expect(layout.zoom).toBe(MAX_ZOOM);
    expect(layout.tiles.length).toBeGreaterThanOrEqual(4);
    expect(layout.tiles.length).toBeLessThanOrEqual(9);
    for (const tile of layout.tiles) {
      expect(tile.url).toBe(`${OSM_TILE_ORIGIN}/${tile.z}/${tile.x}/${tile.y}.png`);
      // Every tile must intersect the visible [0%, 100%] viewport (no off-screen prefetching).
      expect(tile.leftPct + tile.widthPct).toBeGreaterThan(0);
      expect(tile.leftPct).toBeLessThan(100);
      expect(tile.topPct + tile.heightPct).toBeGreaterThan(0);
      expect(tile.topPct).toBeLessThan(100);
    }
    for (const [x, y] of layout.points) {
      expect(x).toBeGreaterThanOrEqual(24);
      expect(x).toBeLessThanOrEqual(520 - 24);
      expect(y).toBeGreaterThanOrEqual(24);
      expect(y).toBeLessThanOrEqual(290 - 24);
    }
  });
});
