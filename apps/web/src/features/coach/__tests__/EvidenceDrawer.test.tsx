import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { Citation } from "../../../api/client";
import { EvidenceDrawer } from "../../../components/EvidenceDrawer";

afterEach(cleanup);

const REFERENCE = { pmid: "12345678", citation: "Autor A. Estudio compartido. 2024.", doi: null };

const citation = (chunk_id: string): Citation => ({
  chunk_id,
  source_title: `Fuente ${chunk_id}`,
  section_title: "Sección",
  excerpt: `Extracto ${chunk_id}`,
  rrf_score: 0.0331,
  cosine_similarity: 0.8,
  references: [REFERENCE],
});

function Harness() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Ver evidencia
      </button>
      <EvidenceDrawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        citations={[citation("a/uno"), citation("b/dos")]}
      />
    </>
  );
}

const openDrawer = () => {
  render(<Harness />);
  const opener = screen.getByRole("button", { name: "Ver evidencia" });
  opener.focus();
  fireEvent.click(opener);
  return opener;
};

describe("CU-04 Evidence Drawer", () => {
  it("shows chunk id, source, excerpt and score of every citation", () => {
    openDrawer();

    for (const id of ["a/uno", "b/dos"]) {
      expect(screen.getByText(id)).toBeDefined();
      expect(screen.getByText(`Fuente ${id}`)).toBeDefined();
      expect(screen.getByText(`Extracto ${id}`)).toBeDefined();
    }
    expect(screen.getAllByText("RRF 0.033")).toHaveLength(2);
  });

  it("lists a reference shared by two citations only once", () => {
    openDrawer();

    expect(screen.getAllByText(REFERENCE.citation, { exact: false })).toHaveLength(1);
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
