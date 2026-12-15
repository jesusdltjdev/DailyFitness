#!/usr/bin/env node
// Regenerates the "Third-party licences" section of NOTICE (production dependencies only).
// Usage: node tools/gen-third-party-notices.mjs [--check]
//   Needs pnpm and uv on PATH, and `uv sync --locked` already run in apps/api.
//   --check exits 1 when NOTICE is out of date instead of rewriting it.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const noticePath = join(root, "NOTICE");
const marker = "## Licencias de terceros";
const shell = process.platform === "win32";
const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, shell });

// Manual entries: the licence cannot be read from metadata, or needs a plain statement.
const manual = {
  psycopg: "LGPL-3.0-only (biblioteca instalada de forma dinámica y sin modificar; se conserva este aviso)",
  "psycopg-binary": "LGPL-3.0-only (instalada de forma dinámica y sin modificar)",
  "psycopg-pool": "LGPL-3.0-only (instalada de forma dinámica y sin modificar)",
  "garmin-fit-sdk":
    "Garmin FIT Protocol License Agreement (propietaria, no OSI). Redistribución en un repositorio público: sin verificar",
};

const rows = new Map(); // key -> [name, version, licence]
const add = (name, version, licence) => rows.set(`${name}@${version}`, [name, version, licence]);

const npm = JSON.parse(run("pnpm", ["licenses", "list", "--prod", "--json"], root));
for (const [licence, pkgs] of Object.entries(npm))
  for (const pkg of pkgs) for (const v of pkg.versions) add(pkg.name, v, licence);

const apiDir = join(root, "apps", "api");
const req = run("uv", ["export", "--locked", "--no-dev", "--no-hashes", "--no-emit-project"], apiDir);
const names = [...req.matchAll(/^([A-Za-z0-9_.-]+)==/gm)].map((m) => m[1]);
const py = JSON.parse(
  run("uv", ["run", "--no-sync", "--with", "pip-licenses", "pip-licenses", "--format=json", "--packages", ...names], apiDir),
);
for (const p of py) add(p.Name, p.Version, manual[p.Name.toLowerCase()] ?? p.License);

const table = [...rows.values()]
  .sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()))
  .map(([n, v, l]) => `| ${n} | ${v} | ${l} |`);

const section = [
  marker,
  "",
  "Generado con `node tools/gen-third-party-notices.mjs` (`pnpm licenses list --prod` y `pip-licenses`). Solo dependencias de producción; no se redistribuye su código desde este repositorio.",
  "",
  "Casos que requieren atención:",
  "",
  "* **psycopg** (LGPL-3.0-only): se instala como biblioteca dinámica sin modificar; se conserva este aviso y el usuario puede sustituirla.",
  "* **garmin-fit-sdk** (Garmin FIT Protocol License Agreement, propietaria): es una dependencia `pip`, no se incluye en el repositorio. Si la redistribución en un repositorio público está permitida: **sin verificar**.",
  "",
  "| Paquete | Versión | Licencia |",
  "| :--- | :--- | :--- |",
  ...table,
  "",
].join("\n");

const current = readFileSync(noticePath, "utf8");
const head = current.includes(marker) ? current.slice(0, current.indexOf(marker)) : `${current.trimEnd()}\n\n`;
const next = head + section;
if (process.argv.includes("--check")) {
  if (next !== current) {
    console.error("NOTICE is out of date: run node tools/gen-third-party-notices.mjs");
    process.exit(1);
  }
} else {
  writeFileSync(noticePath, next);
  console.log(`NOTICE updated: ${rows.size} packages`);
}
