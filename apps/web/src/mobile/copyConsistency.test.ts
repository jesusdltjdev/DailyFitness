import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BRIEFING_AI_NOTICE } from "./briefing/briefingModel";
import { MOBILE_AI_NOTICE } from "./types";

const REPO_ROOT = resolve(__dirname, "../../../..");

describe("es-ES copy consistency", () => {
  it("uses one Art. 50 notice, identical to the API ai_disclaimer", () => {
    expect(MOBILE_AI_NOTICE).toBe("Generado por IA · Orientación deportiva, no consejo médico");
    expect(BRIEFING_AI_NOTICE).toBe(MOBILE_AI_NOTICE);
  });

  it.each([
    "README.md",
    "docs/core/02-REQUIREMENTS_AND_USE_CASES.md",
    "docs/frontend/06-COMPONENT_SPECS.md",
  ])("documents the same notice in %s (RNF-05)", (file) => {
    const doc = readFileSync(resolve(REPO_ROOT, file), "utf-8");
    expect(doc).toContain(MOBILE_AI_NOTICE);
    expect(doc).not.toContain("Propuesta generada con IA");
  });
});
