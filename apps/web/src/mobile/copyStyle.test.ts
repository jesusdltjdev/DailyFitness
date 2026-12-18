import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatSignedOneDecimalEs } from "./data";

/**
 * Spanish number style in the phone UI (es-ES): a percentage keeps a space before the sign
 * («91 %»), and a value that rounds to zero is never signed («0,0», not «−0,0»).
 */
const MOBILE_DIR = resolve(__dirname);

// JSX text such as `{value}%`; CSS values live in style objects and template strings.
const PERCENT_WITHOUT_SPACE = /\}%/;
const CSS_CONTEXT = /style=|`|offset=/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" ? [] : sourceFiles(path);
    }
    return /\.tsx$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

describe("Spanish number style in the phone UI", () => {
  it("puts a space before every percent sign shown as text", () => {
    const offenders = sourceFiles(MOBILE_DIR).flatMap((file) =>
      readFileSync(file, "utf-8")
        .split("\n")
        .flatMap((line, index) =>
          PERCENT_WITHOUT_SPACE.test(line) && !CSS_CONTEXT.test(line)
            ? [`${relative(MOBILE_DIR, file)}:${index + 1}`]
            : [],
        ),
    );
    expect(offenders).toEqual([]);
  });

  it.each([
    [0, "0,0"],
    [-0.04, "0,0"],
    [0.04, "0,0"],
    [1.2, "+1,2"],
    [-2.5, "−2,5"],
    [-0.06, "−0,1"],
  ])("formats %s with one decimal and a sign only when it is not zero", (value, expected) => {
    expect(formatSignedOneDecimalEs(value)).toBe(expected);
  });
});
