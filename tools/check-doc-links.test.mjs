import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkTree, extractCodePaths, extractLinks, headingSlugs, resolveTarget, slugify } from "./check-doc-links.mjs";

test("slugify strips nested tags that could reassemble after one pass", () => {
  assert.equal(slugify("a <<b>b>c"), "a-bc");
  assert.equal(slugify("x <scr<i>ipt>y"), "x-ipty");
});

test("slugify follows GitHub rules", () => {
  assert.equal(slugify("Sección con tilde"), "sección-con-tilde");
  assert.equal(slugify("1. Entorno local"), "1-entorno-local");
  assert.equal(slugify("7.1 Dependabot (`.github/dependabot.yml`)"), "71-dependabot-githubdependabotyml");
  assert.equal(slugify("¿Qué es esto? — Sí"), "qué-es-esto--sí");
  assert.equal(slugify("Ver [la guía](x.md) y **más**"), "ver-la-guía-y-más");
  assert.equal(slugify("snake_case y kebab-case"), "snake_case-y-kebab-case");
});

test("duplicate headings get numeric suffixes and fences are ignored", () => {
  const s = headingSlugs("# A\n## A\n```\n# no\n```\n## A\n");
  assert.deepEqual([...s], ["a", "a-1", "a-2"]);
});

test("resolveTarget handles relative, absolute and anchor-only", () => {
  const root = path.resolve("/r");
  const f = path.join(root, "docs", "a.md");
  assert.equal(resolveTarget(f, "../b.md#x", root).abs, path.join(root, "b.md"));
  assert.equal(resolveTarget(f, "#x", root).abs, f);
  assert.equal(resolveTarget(f, "/c.md", root).abs, path.join(root, "c.md"));
  assert.equal(resolveTarget(f, "a%20b.md", root).abs, path.join(root, "docs", "a b.md"));
});

test("extractors skip code fences and code spans", () => {
  const t = "[x](a.md)\n`[y](no.md)`\n```\n[z](no.md)\n```\n`apps/api/x.py:12`\n";
  assert.deepEqual(extractLinks(t).map((l) => l.href), ["a.md"]);
  assert.deepEqual(extractCodePaths(t), [{ line: 6, path: "apps/api/x.py" }]);
});

test("checkTree reports broken link, anchor and code path with file:line", () => {
  const root = mkdtempSync(path.join(tmpdir(), "doclinks-"));
  mkdirSync(path.join(root, "docs"));
  writeFileSync(path.join(root, "docs", "t.md"), "# Sección con tilde\n");
  writeFileSync(
    path.join(root, "a.md"),
    "[ok](docs/t.md#Sección-con-tilde)\n[ok2](docs/t.md#secci%C3%B3n-con-tilde)\n[bad](missing.md)\n[bad2](docs/t.md#nada)\n`apps/api/app/nope2.py`\n`docs/t.md`\n",
  );
  const { problems } = checkTree(root);
  assert.equal(problems.length, 3, problems.join("\n"));
  assert.match(problems[0], /^a\.md:3: broken link/);
  assert.match(problems[1], /^a\.md:4: broken anchor/);
  assert.match(problems[2], /^a\.md:5: missing path/);
});
