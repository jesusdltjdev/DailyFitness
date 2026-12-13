import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { Citation } from "../../../api/client";
import { EvidenceDrawer } from "../../../components/EvidenceDrawer";
import { formatEvidenceExcerpt } from "../../../mobile/briefing/evidencePlainText";

afterEach(cleanup);

const REFERENCE = { pmid: "12345678", citation: "Autor A. Estudio compartido. 2024.", doi: null };

const FATIGA_CITATIONS: Citation[] = [
  {
    chunk_id: "gestion-carga-coi/evitar-los-picos-bruscos-de-carga",
    source_title: "Gestión de la carga de entrenamiento, ACWR y sRPE",
    section_title: "Evitar los picos bruscos de carga",
    excerpt:
      "El ACWR compara la carga reciente con la habitual y el Pa:Hr mide la deriva en carrera.",
    rrf_score: 0.032,
    cosine_similarity: 0.87,
    references: [REFERENCE],
  },
  {
    chunk_id: "vfc-metaanalisis-recuperacion/interpretar-tendencias-no-una-sola-noche",
    source_title: "Variabilidad cardíaca para modular la carga, alcance y límites",
    section_title: "Interpretar tendencias, no una sola noche",
    excerpt:
      "Un descenso de la VHR nocturna y de la VFC en el margen individual (SWC) aconseja evitar Z4 y Z5.",
    rrf_score: 0.031,
    cosine_similarity: 0.89,
    references: [REFERENCE],
  },
];

function Harness({ citations = FATIGA_CITATIONS }: { citations?: Citation[] }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Ver evidencia utilizada
      </button>
      <EvidenceDrawer isOpen={isOpen} onClose={() => setIsOpen(false)} citations={citations} />
    </>
  );
}

const openDrawer = (citations = FATIGA_CITATIONS) => {
  render(<Harness citations={citations} />);
  const opener = screen.getByRole("button", { name: "Ver evidencia utilizada" });
  opener.focus();
  fireEvent.click(opener);
  return opener;
};

describe("Evidence Drawer", () => {
  it("explains technical jargon in plain es-ES while keeping source titles and citations", () => {
    openDrawer();
    const dialog = screen.getByRole("dialog", { name: "Evidencia científica utilizada" });
    const text = dialog.textContent ?? "";

    // Keeps source titles and deduplicated bibliographic references.
    expect(screen.getByText("Gestión de la carga de entrenamiento, ACWR y sRPE")).toBeDefined();
    expect(
      screen.getByText("Variabilidad cardíaca para modular la carga, alcance y límites"),
    ).toBeDefined();
    expect(screen.getAllByText(REFERENCE.citation, { exact: false })).toHaveLength(1);

    // Removes internal retrieval and database jargon.
    expect(text).not.toContain("pgvector");
    expect(text).not.toContain("HNSW");
    expect(text).not.toContain("tsvector");
    expect(text).not.toContain("RRF");
    expect(text).not.toContain("gestion-carga-coi/");

    // Explains ACWR, Pa:Hr, VHR/VFC, sRPE and zones in everyday Spanish.
    expect(text).toContain("índice de carga reciente frente a la habitual (ACWR)");
    expect(text).toContain("desacoplamiento entre ritmo y pulso (Pa:Hr)");
    expect(text).toContain("variabilidad cardíaca (VHR)");
    expect(screen.getByText("Qué significa cada término")).toBeDefined();
    expect(screen.getByText("Carga reciente frente a la habitual (ACWR)")).toBeDefined();
    expect(screen.getByText("Desacoplamiento entre ritmo y pulso (Pa:Hr)")).toBeDefined();
    expect(screen.getByText("Variabilidad cardíaca (VHR / VFC)")).toBeDefined();
    expect(screen.getByText("Esfuerzo percibido de la sesión (sRPE)")).toBeDefined();

    // Does not duplicate acronyms that are already explained in parentheses.
    expect(text).not.toContain("(margen habitual");
  });

  it("omits the glossary when citations contain no tracked technical terms", () => {
    openDrawer([
      {
        chunk_id: "sobreentrenamiento-consenso/descanso-planificado",
        source_title: "Descanso y recuperación",
        section_title: "Descanso planificado",
        excerpt: "Respetar el día de descanso previsto forma parte del entrenamiento.",
        rrf_score: 0.032,
        cosine_similarity: 0.88,
        references: [],
      },
    ]);

    expect(screen.queryByText("Qué significa cada término")).toBeNull();
  });

  it("capitalizes an expanded acronym at the start of a sentence", () => {
    expect(formatEvidenceExcerpt("ACWR compara la carga reciente.")).toBe(
      "Índice de carga reciente frente a la habitual (ACWR) compara la carga reciente.",
    );
  });

  it("takes focus, keeps Tab inside, closes on Escape and returns focus", () => {
    const opener = openDrawer();
    const close = screen.getByRole("button", { name: "Cerrar" });
    expect(document.activeElement).toBe(close);

    opener.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});
