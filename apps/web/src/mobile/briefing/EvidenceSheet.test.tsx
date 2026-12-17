import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Citation, client, type DailyPrescription } from "../../api/client";
import { mapApiPrescriptionToView, PRESCRIPTION_NETWORK_ERROR_MESSAGE } from "../data";
import { ShowcaseShell } from "../ShowcaseShell";
import { type CoachPrescription, MOBILE_AI_NOTICE } from "../types";
import { EvidenceSheet } from "./EvidenceSheet";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const SHARED_REFERENCE = {
  pmid: "26909534",
  citation: "Vesterinen V et al. Med Sci Sports Exerc. 2016;48(7):1347-1354",
  doi: "10.1249/MSS.0000000000000910",
};

const SAMPLE_CITATIONS: Citation[] = [
  {
    chunk_id: "gestion-carga-coi/evitar-los-picos-bruscos-de-carga",
    source_title: "Gestión de la carga de entrenamiento, ACWR y sRPE",
    section_title: "Evitar los picos bruscos de carga",
    excerpt:
      "El ACWR compara la carga reciente con la habitual y el Pa:Hr mide la deriva en carrera.",
    rrf_score: 0.032,
    cosine_similarity: 0.87,
    references: [SHARED_REFERENCE],
  },
  {
    chunk_id: "vfc-metaanalisis-recuperacion/interpretar-tendencias",
    source_title: "Variabilidad cardíaca para modular la carga",
    section_title: "Interpretar tendencias, no una sola noche",
    excerpt:
      "Un descenso de la VHR nocturna dentro del margen individual (SWC) aconseja evitar Z4 y Z5.",
    rrf_score: 0.031,
    cosine_similarity: 0.89,
    references: [
      SHARED_REFERENCE,
      {
        pmid: "24550842",
        citation: "Stöggl T, Sperlich B. Front Physiol. 2014;5:33",
        doi: null,
      },
    ],
  },
];

function buildApiPrescription(citations: Citation[] = SAMPLE_CITATIONS): DailyPrescription {
  return {
    prescription_date: "2026-12-05",
    plan_variant: "planned_workout",
    source_mode: "precalculated",
    decision_status: "rest",
    discipline: "rest",
    session_title: "Descanso o rodaje suave por veto de seguridad",
    duration_min: 30,
    target_intensity: "Z2 suave",
    max_allowed_zone: "Z2",
    safety_flags: ["MODULATE_TO_Z2"],
    workout_blocks: [],
    training_session: {
      run_segments: [],
      strength_exercises: [],
      mobility_min: 0,
      session_date: "2026-12-05",
      discipline: "running",
      session_kind: "easy_run",
      title: "Rodaje suave en Z2",
      decision_status: "modify_intensity",
      safety_flags: ["MODULATE_TO_Z2"],
      parts: ["running"],
      duration_min: 30,
    },
    nutrition_snapshot: {
      kcal_today: 2060,
      protein_g: 132,
      carbs_g: 235,
      fat_g: 64,
      pre_workout_cho_g_range: [20, 40],
      planned_intra_cho_g_per_h_range: [0, 0],
      post_workout_cho_g_range: [30, 50],
      post_workout_pro_g: 28,
      reds_floor_triggered: false,
    },
    physiology_snapshot: {
      fitness_score: 52,
      hrv_status: "critical",
      z_score_today: -1.9,
      rhr_delta_bpm: 5,
      sleep_hours_today: 4.75,
      acwr: 1.38,
      acwr_status: "caution",
      monotony_7d: 1.4,
      last_session_rpe: 8,
      post_session_rating: 2,
      history_days: 14,
    },
    citations,
    coach_rationale:
      "Con sueño por debajo de 5 h y VHR en caída, la evidencia respalda limitar el esfuerzo a Z2.",
    ai_disclaimer: "Generado por IA · Orientación deportiva, no consejo médico",
    llm_provider: "local_openai_compatible",
    llm_model: "qwen3.5-9b-coach",
    template_keys: ["veto_critical_hrv_sleep"],
    from_fallback: false,
  };
}

function SheetHarness({
  status = "ready",
  prescription = mapApiPrescriptionToView(buildApiPrescription(), "demo-fatiga"),
  errorMessage = null,
  onRetry = vi.fn(),
}: {
  status?: "idle" | "loading" | "ready" | "error";
  prescription?: CoachPrescription | null;
  errorMessage?: string | null;
  onRetry?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setIsOpen(true)}>
        Ver evidencia utilizada
      </button>
      <EvidenceSheet
        isOpen={isOpen}
        status={status}
        prescription={prescription}
        errorMessage={errorMessage}
        onClose={() => setIsOpen(false)}
        onRetry={onRetry}
      />
    </div>
  );
}

describe("EvidenceSheet (CU-04, RF-10)", () => {
  it("renders cited chunks in plain es-ES with DOI/PubMed links, glossary, Art. 50 notice, and keeps raw RRF jargon out of the visible text", () => {
    render(<SheetHarness />);
    const opener = screen.getByRole("button", { name: "Ver evidencia utilizada" });
    opener.focus();
    fireEvent.click(opener);

    const dialog = screen.getByRole("dialog", { name: "Evidencia utilizada" });
    const text = dialog.textContent ?? "";

    expect(screen.getAllByTestId("evidence-citation-card")).toHaveLength(2);
    expect(screen.getByText("Gestión de la carga de entrenamiento, ACWR y sRPE")).toBeDefined();
    expect(screen.getByText("Variabilidad cardíaca para modular la carga")).toBeDefined();

    // Plain-Spanish expansion via moved evidencePlainText.ts
    expect(text).toContain("índice de carga reciente frente a la habitual (ACWR)");
    expect(text).toContain("desacoplamiento entre ritmo y pulso (Pa:Hr)");
    expect(text).toContain("variabilidad cardíaca (VHR)");
    expect(text).not.toContain("(margen habitual");

    // Plain-Spanish glossary & deduplicated references
    expect(screen.getByTestId("evidence-glossary")).toBeDefined();
    const refs = screen.getByTestId("evidence-references");
    expect(within(refs).getAllByText(SHARED_REFERENCE.citation, { exact: false })).toHaveLength(1);

    // Safe HTTPS DOI & PubMed links
    const doiLinks = within(dialog).getAllByRole("link", {
      name: "DOI 10.1249/MSS.0000000000000910",
    });
    expect(doiLinks[0]?.getAttribute("href")).toBe("https://doi.org/10.1249/MSS.0000000000000910");
    const pubmedLinks = within(dialog).getAllByRole("link", { name: "PubMed 24550842" });
    expect(pubmedLinks[0]?.getAttribute("href")).toBe("https://pubmed.ncbi.nlm.nih.gov/24550842/");

    // Art. 50 notice kept; no emojis; no internal retrieval jargon visible
    expect(text).toContain("Generado por IA · Orientación deportiva, no consejo médico");
    expect(EMOJI_PATTERN.test(text)).toBe(false);
    expect(text).not.toContain("pgvector");
    expect(text).not.toContain("HNSW");
    expect(text).not.toContain("tsvector");
    expect(text).not.toContain("RRF");

    // Keyboard accessibility: focus, Escape close, focus restore
    const closeBtn = within(dialog).getByRole("button", { name: "Cerrar" });
    expect(document.activeElement).toBe(closeBtn);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("keeps chunk_id and relevance in a collapsed «Detalles técnicos» disclosure per item (RF-10)", () => {
    render(<SheetHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Ver evidencia utilizada" }));

    const disclosures = screen.getAllByTestId("evidence-technical-details") as HTMLDetailsElement[];
    expect(disclosures).toHaveLength(2);
    for (const disclosure of disclosures) {
      expect(disclosure.open).toBe(false);
      expect(within(disclosure).getByText("Detalles técnicos").tagName).toBe("SUMMARY");
    }

    const [first, second] = disclosures as [HTMLDetailsElement, HTMLDetailsElement];
    first.open = true;
    expect(first.open).toBe(true);
    expect(second.open).toBe(false);
    expect(within(first).getByTestId("evidence-chunk-id").textContent).toBe(
      "gestion-carga-coi/evitar-los-picos-bruscos-de-carga",
    );
    expect(within(first).getByTestId("evidence-relevance").textContent).toBe("Relevancia 0,87");
    expect(within(first).getByText(/más cerca de 1/)).toBeDefined();
    expect(within(second).getByTestId("evidence-relevance").textContent).toBe("Relevancia 0,89");
    expect(screen.getByRole("dialog").textContent).not.toContain("RRF");
  });

  it("shows an honest empty state when the prescription has no citations", () => {
    const emptyPrescription = mapApiPrescriptionToView(buildApiPrescription([]), "demo-optimo");
    render(<SheetHarness status="ready" prescription={emptyPrescription} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver evidencia utilizada" }));

    expect(screen.getByTestId("evidence-sheet-empty")).toBeDefined();
    expect(screen.getByText("No hay citas registradas para esta prescripción.")).toBeDefined();
    expect(screen.queryByTestId("evidence-citation-card")).toBeNull();
    expect(screen.queryByTestId("evidence-glossary")).toBeNull();
    expect(screen.queryByTestId("evidence-references")).toBeNull();
  });

  it("shows an honest Spanish error with Reintentar and never fabricates evidence on API failure", () => {
    const onRetry = vi.fn();
    render(
      <SheetHarness
        status="error"
        prescription={null}
        errorMessage={PRESCRIPTION_NETWORK_ERROR_MESSAGE}
        onRetry={onRetry}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver evidencia utilizada" }));

    const alert = screen.getByTestId("evidence-sheet-error");
    expect(within(alert).getByText("No se pudo cargar la evidencia científica")).toBeDefined();
    expect(within(alert).getByText(PRESCRIPTION_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(
      within(alert).getByText("No se ha mostrado evidencia inventada sin respuesta del servidor."),
    ).toBeDefined();
    expect(screen.queryByTestId("evidence-citation-card")).toBeNull();
    expect(screen.getByText(MOBILE_AI_NOTICE)).toBeDefined();

    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("BriefingFlow + EvidenceSheet API integration (CU-04)", () => {
  it("loads the demo coach prescription from POST .../prescribe-demo, opens the sheet, and recovers from 503 on Reintentar", async () => {
    let attempts = 0;
    const requestedUrls: string[] = [];

    vi.stubGlobal("fetch", async (request: Request) => {
      requestedUrls.push(request.url);
      if (request.url.includes("/api/v1/coach/prescribe-demo")) {
        attempts += 1;
        if (attempts === 1) {
          return jsonResponse(503, { detail: "SERVICE_UNAVAILABLE" });
        }
        return jsonResponse(200, buildApiPrescription());
      }
      return jsonResponse(404, { detail: "NOT_FOUND" });
    });
    client.setConfig({ fetch: globalThis.fetch });

    render(<ShowcaseShell initialScenarioId="fatigue_veto" />);
    const phone = screen.getByTestId("phone-frame");
    fireEvent.click(within(phone).getByRole("button", { name: "Briefing de hoy" }));

    const progress = within(phone).getByRole("progressbar");
    while (Number(progress.getAttribute("aria-valuenow")) < 5) {
      fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
    }

    // First attempt returns 503: honest Spanish error shown, never fabricated citations
    const errorCard = await within(phone).findByTestId("coach-prescription-error");
    expect(within(errorCard).getByText(PRESCRIPTION_NETWORK_ERROR_MESSAGE)).toBeDefined();

    // Opening the sheet while API is down also shows honest error + Reintentar
    fireEvent.click(within(errorCard).getByRole("button", { name: "Ver evidencia utilizada" }));
    const sheetError = within(phone).getByTestId("evidence-sheet-error");
    expect(within(sheetError).getByText(PRESCRIPTION_NETWORK_ERROR_MESSAGE)).toBeDefined();

    // Retry recovers from the API and renders the real citations inside the sheet
    fireEvent.click(within(sheetError).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => {
      expect(within(phone).getAllByTestId("evidence-citation-card")).toHaveLength(2);
    });
    expect(
      requestedUrls.filter((url) => url.includes("/api/v1/coach/prescribe-demo")),
    ).toHaveLength(2);

    // Close sheet and verify the API-backed recommendation card is visible
    fireEvent.click(within(phone).getByRole("button", { name: "Cerrar" }));
    expect(within(phone).queryByTestId("evidence-sheet")).toBeNull();
    const recCard = within(phone).getByTestId("coach-recommendation-card");
    expect(
      within(recCard).getByText(
        "Con sueño por debajo de 5 h y VHR en caída, la evidencia respalda limitar el esfuerzo a Z2.",
      ),
    ).toBeDefined();
  });
});
