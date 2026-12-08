import { describe, expect, it } from "vitest";
import config from "../../vercel.json";

const PRODUCTION_API = "https://dailyfitness-api.vercel.app";
const OSM_TILES = "https://tile.openstreetmap.org";

function headersFor(source: string): Record<string, string> {
  const rule = config.headers.find((entry) => entry.source === source);
  return Object.fromEntries((rule?.headers ?? []).map(({ key, value }) => [key, value]));
}

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy.split(";").map((part) => {
      const [name = "", ...values] = part.trim().split(/\s+/);
      return [name, values];
    }),
  );
}

describe("vercel.json security headers", () => {
  const page = headersFor("/(.*)");
  const csp = directives(page["Content-Security-Policy"] ?? "");

  it("only lets the app talk to itself and the production API", () => {
    expect(csp.get("connect-src")).toEqual(["'self'", PRODUCTION_API]);
  });

  it("allows OpenStreetMap tiles in img-src only", () => {
    expect(csp.get("img-src")).toEqual(["'self'", "data:", "blob:", OSM_TILES]);
    for (const [directive, values] of csp.entries()) {
      if (directive !== "img-src") {
        expect(values, `${directive} must not include OSM tiles`).not.toContain(OSM_TILES);
      }
    }
  });

  it("allows no third-party or inline scripts and no framing", () => {
    expect(csp.get("script-src")).toEqual(["'self'"]);
    expect(csp.get("object-src")).toEqual(["'none'"]);
    expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
    expect(page["X-Frame-Options"]).toBe("DENY");
    expect(page["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("caches only the content-hashed build assets for good", () => {
    expect(headersFor("/assets/(.*)")["Cache-Control"]).toContain("immutable");
    expect(page["Cache-Control"]).toBeUndefined();
  });
});
