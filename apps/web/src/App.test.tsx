import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, isLegacyDesktopRoute, LegacyDesktopApp } from "./App";
import { client, type DailyPrescription } from "./api/client";
import { AI_NOTICE, CoachCard, FALLBACK_NOTICE, GUARDRAIL_NOTICE } from "./components/CoachCard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const PRESCRIPTION = {
  session_title: "Sesión del perfil óptimo",
  coach_rationale: "Mantén el plan.",
  decision_status: "maintain_plan",
  source_mode: "precalculated",
  safety_flags: [],
  workout_blocks: [],
  citations: [],
};

describe("App routing", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("renders the mobile showcase by default on /", () => {
    render(<App />);

    expect(screen.getByTestId("phone-frame")).toBeDefined();
    expect(screen.getByLabelText("Selector de escenarios demo")).toBeDefined();
    expect(screen.queryByLabelText("Perfil fisiológico")).toBeNull();
  });

  it("keeps the API-connected desktop app at /?legacy=1", () => {
    vi.stubGlobal("fetch", async () => json(404, { detail: "PROFILE_HAS_NO_DATA" }));
    client.setConfig({ fetch: globalThis.fetch });
    window.history.replaceState(null, "", "/?legacy=1");
    render(<App />);

    expect(screen.getByLabelText("Perfil fisiológico")).toBeDefined();
    expect(screen.queryByTestId("phone-frame")).toBeNull();
  });

  it("detects ?legacy=1 and #/legacy only", () => {
    expect(isLegacyDesktopRoute({ search: "", hash: "" })).toBe(false);
    expect(isLegacyDesktopRoute({ search: "?legacy=0", hash: "" })).toBe(false);
    expect(isLegacyDesktopRoute({ search: "?mock=1", hash: "" })).toBe(false);
    expect(isLegacyDesktopRoute({ search: "?legacy=1", hash: "" })).toBe(true);
    expect(isLegacyDesktopRoute({ search: "?foo=bar&legacy=1", hash: "" })).toBe(true);
    expect(isLegacyDesktopRoute({ search: "", hash: "#/legacy" })).toBe(true);
    expect(isLegacyDesktopRoute({ search: "", hash: "#/legacy/resumen" })).toBe(true);
  });
});

describe("LegacyDesktopApp (Web MVP)", () => {
  it("shows a first-use state, not a connection error, for a profile without data", async () => {
    vi.stubGlobal("fetch", async () => json(404, { detail: "PROFILE_HAS_NO_DATA" }));
    client.setConfig({ fetch: globalThis.fetch });
    render(<LegacyDesktopApp />);

    expect(await screen.findByText("Todavía no hay datos para este perfil.")).toBeDefined();
    expect(screen.queryByText(/No se pudo conectar/)).toBeNull();
  });

  it("renders DailyFitness shell, demo profiles with display names only, and Art. 50 notice", async () => {
    vi.stubGlobal("fetch", async (request: Request) =>
      request.url.endsWith("/api/v1/profiles")
        ? json(200, {
            profiles: [
              { user_id: "demo-optimo", display_label: "Atleta Óptimo", is_demo: true },
              { user_id: "demo-fatiga", display_label: "Fatiga / VHR Crítica", is_demo: true },
              { user_id: "demo-doble", display_label: "Día Doble Sesión", is_demo: true },
              { user_id: "personal-garmin", display_label: "Perfil Personal", is_demo: false },
            ],
          })
        : json(404, { detail: "NOT_FOUND" }),
    );
    client.setConfig({ fetch: globalThis.fetch });
    render(<LegacyDesktopApp />);

    expect(screen.getByText("DailyFitness")).toBeDefined();
    expect(screen.getByText(AI_NOTICE)).toBeDefined();

    const selector = screen.getByLabelText("Perfil fisiológico") as HTMLSelectElement;
    await waitFor(() => {
      const optionLabels = Array.from(selector.options).map((opt) => opt.textContent);
      expect(optionLabels).toEqual(["Atleta Óptimo", "Fatiga / VHR Crítica", "Día Doble Sesión"]);
    });

    const optionValues = Array.from(selector.options).map((opt) => opt.value);
    expect(optionValues).toContain("demo-optimo");
    expect(optionValues).toContain("demo-fatiga");
    expect(optionValues).toContain("demo-doble");
    expect(optionValues).not.toContain("personal-garmin");

    const renderedText = document.body.textContent ?? "";
    expect(renderedText).toContain("Perfil activo: Atleta Óptimo");
    expect(renderedText).not.toContain("demo-optimo");
    expect(renderedText).not.toContain("demo-fatiga");
    expect(renderedText).not.toContain("demo-doble");
    expect(renderedText).not.toContain("personal-garmin");

    fireEvent.change(selector, { target: { value: "demo-fatiga" } });
    expect(document.body.textContent).toContain("Perfil activo: Fatiga / VHR Crítica");
    expect(document.body.textContent).not.toContain("demo-fatiga");
  });

  it("lets the keyboard skip the menu", () => {
    render(<LegacyDesktopApp />);

    const skip = screen.getByRole("link", { name: "Saltar al contenido" });
    expect(skip.getAttribute("href")).toBe(`#${screen.getByRole("main").id}`);
  });

  it("never keeps one profile's prescription on screen for another", async () => {
    vi.stubGlobal("fetch", async (request: Request) =>
      request.url.includes("/demo-optimo/prescription")
        ? json(200, PRESCRIPTION)
        : json(404, { detail: "NOT_FOUND" }),
    );
    // The generated client captures fetch at setup time, so hand it the stub explicitly.
    client.setConfig({ fetch: globalThis.fetch });
    render(<LegacyDesktopApp />);
    await screen.findByText(PRESCRIPTION.session_title);

    fireEvent.change(screen.getByLabelText("Perfil fisiológico"), {
      target: { value: "demo-fatiga" },
    });

    await waitFor(() => screen.getByText(/no tiene una prescripción precalculada/));
    expect(screen.queryByText(PRESCRIPTION.session_title)).toBeNull();
  });

  it("offers no Live mode or key entry in the public demo build", () => {
    vi.stubEnv("VITE_ENABLE_LIVE_COACH", "");
    render(<LegacyDesktopApp />);

    expect(screen.queryByRole("button", { name: "Live" })).toBeNull();
    expect(screen.queryByText("Motor Coach IA")).toBeNull();
  });

  it("opens the Live modal locally, needs no key for the local model, and clears keys", () => {
    vi.stubEnv("VITE_ENABLE_LIVE_COACH", "true");
    render(<LegacyDesktopApp />);

    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(screen.getByRole("dialog", { name: "Configuración Live BYOK" })).toBeDefined();
    expect(screen.queryByLabelText("API Key efímera (X-LLM-API-Key)")).toBeNull();
    fireEvent.change(screen.getByLabelText("Proveedor LLM (X-LLM-Provider)"), {
      target: { value: "gemini" },
    });

    const keyInput = screen.getByLabelText("API Key efímera (X-LLM-API-Key)") as HTMLInputElement;
    fireEvent.change(keyInput, { target: { value: "sk-test-ephemeral" } });
    expect(keyInput.value).toBe("sk-test-ephemeral");

    fireEvent.click(screen.getByRole("button", { name: "Borrar clave de memoria" }));
    expect(keyInput.value).toBe("");
  });

  it("blocks the personal profile on first use until both levels are saved", async () => {
    vi.stubEnv("VITE_ENABLE_PERSONAL_PROFILE", "true");
    let levels = {
      running: {
        level: "experienced",
        origin: null as "manual" | "auto" | null,
        changed_on: null as string | null,
        previous_level: null,
        can_undo: false,
      },
      strength: {
        level: "experienced",
        origin: null as "manual" | "auto" | null,
        changed_on: null as string | null,
        previous_level: null,
        can_undo: false,
      },
    };
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.url.endsWith("/api/v1/users")) {
        return json(200, {
          profiles: [
            { user_id: "demo-optimo", display_label: "Atleta Óptimo", is_demo: true },
            { user_id: "personal-garmin", display_label: "Perfil Personal", is_demo: false },
          ],
        });
      }
      if (request.url.endsWith("/personal-garmin/levels")) {
        return json(200, levels);
      }
      if (request.method === "PUT" && request.url.includes("/personal-garmin/levels/")) {
        const discipline = request.url.endsWith("/running") ? "running" : "strength";
        const body = JSON.parse(await request.text()) as { level: string };
        levels = {
          ...levels,
          [discipline]: {
            level: body.level,
            origin: "manual",
            changed_on: "2026-12-08",
            previous_level: null,
            can_undo: false,
          },
        };
        return json(200, levels);
      }
      return json(404, { detail: "PROFILE_HAS_NO_DATA" });
    });
    client.setConfig({ fetch: globalThis.fetch });
    render(<LegacyDesktopApp />);

    const selector = screen.getByLabelText("Perfil fisiológico") as HTMLSelectElement;
    await waitFor(() => expect(selector.options.length).toBe(2));

    fireEvent.change(selector, { target: { value: "personal-garmin" } });

    expect(await screen.findByText("Elige tu nivel inicial")).toBeDefined();
    expect(screen.queryByText("Todavía no hay datos para este perfil.")).toBeNull();

    const runningGroup = screen.getByRole("group", { name: /nivel en carrera/i });
    const strengthGroup = screen.getByRole("group", { name: /nivel en fuerza/i });
    fireEvent.click(within(runningGroup).getByRole("button", { name: /Intermedio/ }));
    fireEvent.click(within(strengthGroup).getByRole("button", { name: /Principiante/ }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar niveles" }));

    expect(await screen.findByText("Todavía no hay datos para este perfil.")).toBeDefined();
    expect(screen.queryByText("Elige tu nivel inicial")).toBeNull();
  });
});

describe("Guardrail banner", () => {
  const renderCard = (overrides: Partial<DailyPrescription>) =>
    render(
      <CoachCard
        prescription={{ ...(PRESCRIPTION as unknown as DailyPrescription), ...overrides }}
        isLoading={false}
        isRestMode={false}
        isAccepted={false}
        isRecalculating={false}
        onAccept={vi.fn()}
        onPostpone={vi.fn()}
        onRestore={vi.fn()}
        onOpenEvidence={vi.fn()}
      />,
    );

  it.each<[DailyPrescription["decision_status"], DailyPrescription["safety_flags"], boolean]>([
    ["maintain_plan", [], false],
    ["maintain_plan", ["HYBRID_SPACING"], false],
    ["maintain_plan", ["COLD_START_SAFE"], false],
    ["rest", [], false],
    ["modify_intensity", ["REDS_FLOOR"], false],
    ["modify_intensity", ["MODULATE_TO_Z2"], true],
    ["active_recovery", ["VETO_Z4_Z5", "OVERLOAD_SPIKE"], true],
    ["rest", ["SEVERE_BIOMETRIC_ANOMALY"], true],
  ])("%s with flags %j shows banner: %s", (decision_status, safety_flags, shown) => {
    renderCard({ decision_status, safety_flags });

    expect(screen.queryByText(GUARDRAIL_NOTICE) !== null).toBe(shown);
    // The rationale appears once: the banner never repeats it.
    expect(screen.getAllByText(PRESCRIPTION.coach_rationale, { exact: false })).toHaveLength(1);
  });

  it.each([true, false])("from_fallback=%s controls the fallback notice", (from_fallback) => {
    renderCard({ from_fallback });

    expect(screen.queryByText(FALLBACK_NOTICE) !== null).toBe(from_fallback);
  });
});
