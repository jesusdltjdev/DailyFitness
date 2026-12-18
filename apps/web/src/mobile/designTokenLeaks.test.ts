import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Design-token guard (finding F-010): `src/index.css` mirrors tokens/dailyfitness.tokens.json as the
 * single source of colour. Hex literals in the phone UI may only go down, and a literal whose value
 * is exactly a token must use the token class or CSS variable instead.
 */
const MOBILE_DIR = resolve(__dirname);
const INDEX_CSS = resolve(__dirname, "../index.css");

/** Hex literals still allowed in apps/web/src/mobile (non-test files). Lower it when you remove some. */
const HEX_LITERAL_BASELINE = 491;

const HEX = /#[0-9a-fA-F]{6}\b/g;
const TOKEN_CLASS_LITERAL =
  /\b(?:bg|text|border|border-[tblrxy]|divide|ring|ring-offset|outline|from|via|to|fill|stroke|decoration|accent|caret)-\[(#[0-9a-fA-F]{6})\]/g;
const TOKEN_SVG_ATTRIBUTE = /\b(?:fill|stroke|stopColor)="(#[0-9a-fA-F]{6})"/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" ? [] : sourceFiles(path);
    }
    return /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

function tokenHexValues(): Map<string, string> {
  const css = readFileSync(INDEX_CSS, "utf-8");
  const tokens = new Map<string, string>();
  for (const match of css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6});/g)) {
    tokens.set((match[2] ?? "").toLowerCase(), match[1] ?? "");
  }
  return tokens;
}

describe("design tokens in the phone UI", () => {
  const files = sourceFiles(MOBILE_DIR).map((path) => ({
    path,
    text: readFileSync(path, "utf-8"),
  }));

  it("reads the token colours from index.css", () => {
    expect(tokenHexValues().size).toBeGreaterThanOrEqual(15);
  });

  it("never hard-codes a hex that is exactly a token value (use the token class or variable)", () => {
    const tokens = tokenHexValues();
    const leaks: string[] = [];
    for (const { path, text } of files) {
      for (const pattern of [TOKEN_CLASS_LITERAL, TOKEN_SVG_ATTRIBUTE]) {
        for (const match of text.matchAll(pattern)) {
          const token = tokens.get((match[1] ?? "").toLowerCase());
          if (token) {
            leaks.push(`${path.slice(MOBILE_DIR.length + 1)}: ${match[0]} -> --color-${token}`);
          }
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it("keeps the number of hex literals at or below the baseline", () => {
    const total = files.reduce((sum, { text }) => sum + (text.match(HEX)?.length ?? 0), 0);
    expect(total, "new hex literal: use a token or lower HEX_LITERAL_BASELINE").toBeLessThanOrEqual(
      HEX_LITERAL_BASELINE,
    );
  });
});
