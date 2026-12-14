import { describe, expect, it } from "vitest";
import { BRIEFING_AI_NOTICE } from "./briefing/briefingModel";
import { MOBILE_AI_NOTICE } from "./types";

describe("es-ES copy consistency", () => {
  it("uses one Art. 50 notice, identical to the API ai_disclaimer", () => {
    expect(MOBILE_AI_NOTICE).toBe("Generado por IA · Orientación deportiva, no consejo médico");
    expect(BRIEFING_AI_NOTICE).toBe(MOBILE_AI_NOTICE);
  });
});
