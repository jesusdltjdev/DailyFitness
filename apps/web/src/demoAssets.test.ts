import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const DEMO_DIR = resolve(__dirname, "../../../docs/assets/demo");
const MB = 1024 * 1024;

describe("README demo assets stay within their size budget", () => {
  it.each([
    ["demo-movil.webp", 3 * MB],
    ["demo-movil.mp4", 8 * MB],
    ["demo-corto.gif", 4 * MB],
    ["01-resumen.webp", 0.5 * MB],
    ["02-evidencia.webp", 0.5 * MB],
    ["03-sesion-no-realizada.webp", 0.5 * MB],
  ])("%s exists and is at most %d bytes", (name, budget) => {
    const file = resolve(DEMO_DIR, name);
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThanOrEqual(budget);
  });
});
