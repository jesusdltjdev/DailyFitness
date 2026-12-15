import { describe, expect, it } from "vitest";
import type { Citation } from "../../api/client";
import { collectEvidenceGlossary, formatEvidenceExcerpt } from "./evidencePlainText";

function citation(overrides: Partial<Citation>): Citation {
  return {
    source_title: "Guía",
    section_title: "Sección",
    excerpt: "",
    ...overrides,
  } as Citation;
}

describe("formatEvidenceExcerpt", () => {
  it("expands an acronym mid-sentence in lower case", () => {
    expect(formatEvidenceExcerpt("Un ACWR alto sugiere descanso.")).toBe(
      "Un índice de carga reciente frente a la habitual (ACWR) alto sugiere descanso.",
    );
  });

  it("capitalizes the replacement at sentence start", () => {
    expect(formatEvidenceExcerpt("ACWR alto.")).toMatch(/^Índice de carga reciente/);
    expect(formatEvidenceExcerpt("Bien. SWC superado.")).toContain("Bien. Margen habitual");
  });

  it("keeps the matched acronym for the HRV family", () => {
    expect(formatEvidenceExcerpt("La VFC bajó.")).toBe("La variabilidad cardíaca (VFC) bajó.");
  });

  it("does not duplicate an already explained acronym", () => {
    const text = "variabilidad cardíaca (VFC) estable";
    expect(formatEvidenceExcerpt(text)).toBe(text);
  });

  it("replaces only the first occurrence per term", () => {
    const out = formatEvidenceExcerpt("sRPE alto y sRPE bajo");
    expect(out.match(/esfuerzo percibido/gi)).toHaveLength(1);
  });

  it("leaves text without technical terms untouched", () => {
    expect(formatEvidenceExcerpt("Dormir bien ayuda.")).toBe("Dormir bien ayuda.");
  });
});

describe("collectEvidenceGlossary", () => {
  it("returns empty for no citations", () => {
    expect(collectEvidenceGlossary([])).toEqual([]);
  });

  it("returns only the terms present in titles, sections or excerpts", () => {
    const glossary = collectEvidenceGlossary([
      citation({ excerpt: "El ACWR subió" }),
      citation({ section_title: "Zonas Z2 y Z4" }),
    ]);
    expect(glossary.map((g) => g.key)).toEqual(["acwr", "zones"]);
    expect(glossary[0]?.label).toBe("Carga reciente frente a la habitual (ACWR)");
  });

  it("returns entries without internal matcher fields", () => {
    const [entry] = collectEvidenceGlossary([citation({ source_title: "TRIMP" })]);
    expect(Object.keys(entry ?? {}).sort()).toEqual(["explanation", "key", "label"]);
  });

  it("returns nothing when no term appears", () => {
    expect(collectEvidenceGlossary([citation({ excerpt: "Descanso activo" })])).toEqual([]);
  });
});
