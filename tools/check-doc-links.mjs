#!/usr/bin/env node
// Documentation integrity check: relative links, #anchors and repo paths in inline code.
// Dependency-free (Node >= 18). Usage: node tools/check-doc-links.mjs [--external] [--root <dir>]
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CODE_PATH_ROOTS = ["apps", "docs", "tools", "scripts", "knowledge", ".github", "db", "tokens"];

// Intentional examples and private or gitignored material that must not exist in the tree.
export const IGNORED_CODE_PATHS = [
  /^docs\/history\/\d{4}-/, // example names of rotating logs
  /^\.ai-bus(\/|$)/, // gitignored agent bus
  /^apps\/api\/app\/nope\.py$/, // fixture used by the checker's own tests
  /^docs\/readme-update$/, // branch-name example in CONTRIBUTING.md
  /^apps\/api\/tests\/evals\/results\//, // gitignored local eval results (never committed)
];

// Append-only historical logs cite files and branches that have since been renamed or deleted.
const CODE_PATH_EXEMPT_FILES = [/^docs\/history\//];

// Docs cite API-side paths relative to apps/api (scripts/, db/).
const RELATIVE_BASES = ["", "apps/api"];

export function stripFences(text) {
  const lines = text.split("\n");
  let fence = null;
  return lines.map((line) => {
    const m = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (m) {
      if (!fence) fence = m[1][0].repeat(m[1].length);
      else if (m[1][0] === fence[0] && m[1].length >= fence.length && line.trim() === m[1]) fence = null;
      return "";
    }
    return fence ? "" : line;
  });
}

// Apply a replacement until the text stops changing, so nested input such as "<<b>b>" cannot reassemble a tag.
function replaceUntilStable(text, pattern, replacement) {
  let previous;
  let current = text;
  do {
    previous = current;
    current = current.replace(pattern, replacement);
  } while (current !== previous);
  return current;
}

function plainHeadingText(raw) {
  const noTrailingHashes = raw.replace(/\s+#+\s*$/, "");
  const noLinks = replaceUntilStable(noTrailingHashes, /!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  return replaceUntilStable(noLinks, /<[^>]+>/g, "").trim();
}

// GitHub-style slug: lowercase, drop everything but letters, digits, spaces, "-" and "_", spaces -> "-".
export function slugify(text) {
  return plainHeadingText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .replace(/ /g, "-");
}

export function headingSlugs(text) {
  const seen = new Map();
  const slugs = new Set();
  for (const line of stripFences(text)) {
    const m = line.match(/^ {0,3}#{1,6}\s+(.+?)\s*$/);
    if (!m) continue;
    const base = slugify(m[1]);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    slugs.add(n === 0 ? base : `${base}-${n}`);
  }
  // Explicit HTML anchors are valid targets too.
  for (const m of text.matchAll(/<a\s+(?:name|id)="([^"]+)"/g)) slugs.add(m[1]);
  return slugs;
}

export function resolveTarget(fromFile, href, root) {
  const [rawPath, ...rest] = href.split("#");
  const anchor = rest.length ? rest.join("#") : null;
  let pathPart = rawPath;
  try {
    pathPart = decodeURIComponent(rawPath);
  } catch {
    // keep raw
  }
  const abs = pathPart === ""
    ? fromFile
    : pathPart.startsWith("/")
      ? path.join(root, pathPart)
      : path.resolve(path.dirname(fromFile), pathPart);
  return { abs, anchor };
}

export function extractLinks(text) {
  const out = [];
  stripFences(text).forEach((line, i) => {
    const noCode = line.replace(/`[^`]*`/g, (s) => " ".repeat(s.length));
    for (const m of noCode.matchAll(/!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
      out.push({ line: i + 1, href: m[1] });
    }
    const ref = noCode.match(/^\s{0,3}\[[^\]]+\]:\s+<?(\S+?)>?(?:\s|$)/);
    if (ref) out.push({ line: i + 1, href: ref[1] });
  });
  return out;
}

export function extractCodePaths(text) {
  const out = [];
  stripFences(text).forEach((line, i) => {
    for (const m of line.matchAll(/`([^`\n]+)`/g)) {
      const raw = m[1].trim();
      const p = raw.replace(/[:#]\d+(-\d+)?$/, "").replace(/#[\w-]+$/, "");
      if (!/^[\w.\-/]+$/.test(p) || p.includes("..")) continue;
      if (!CODE_PATH_ROOTS.some((r) => p === r || p.startsWith(`${r}/`))) continue;
      if (!p.includes("/")) continue;
      out.push({ line: i + 1, path: p });
    }
  });
  return out;
}

const isExternal = (h) => h.includes("|") || /^[a-z][a-z0-9+.-]*:/i.test(h);

function listMarkdown(root) {
  try {
    const out = execFileSync("git", ["ls-files", "-z", "*.md"], { cwd: root, encoding: "utf8" });
    return out.split("\0").filter(Boolean);
  } catch {
    const acc = [];
    const walk = (dir) => {
      for (const e of readdirSync(dir)) {
        if (e === "node_modules" || e === ".git") continue;
        const full = path.join(dir, e);
        if (statSync(full).isDirectory()) walk(full);
        else if (e.endsWith(".md")) acc.push(path.relative(root, full).split(path.sep).join("/"));
      }
    };
    walk(root);
    return acc;
  }
}

export function checkTree(root) {
  const problems = [];
  const slugCache = new Map();
  const slugsOf = (abs) => {
    if (!slugCache.has(abs)) slugCache.set(abs, headingSlugs(readFileSync(abs, "utf8")));
    return slugCache.get(abs);
  };
  const externals = [];
  for (const rel of listMarkdown(root)) {
    const file = path.join(root, rel);
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    for (const { line, href } of extractLinks(text)) {
      if (isExternal(href)) {
        if (/^https?:/i.test(href)) externals.push({ rel, line, href });
        continue;
      }
      const { abs, anchor } = resolveTarget(file, href, root);
      if (!existsSync(abs)) {
        problems.push(`${rel}:${line}: broken link -> ${href}`);
        continue;
      }
      if (anchor && abs.endsWith(".md") && statSync(abs).isFile()) {
        let a = anchor;
        try {
          a = decodeURIComponent(anchor);
        } catch {
          // keep raw
        }
        if (!slugsOf(abs).has(a.toLowerCase())) problems.push(`${rel}:${line}: broken anchor -> ${href}`);
      }
    }
    if (CODE_PATH_EXEMPT_FILES.some((re) => re.test(rel))) continue;
    for (const { line, path: p } of extractCodePaths(text)) {
      if (IGNORED_CODE_PATHS.some((re) => re.test(p))) continue;
      if (!RELATIVE_BASES.some((b) => existsSync(path.join(root, b, p)))) problems.push(`${rel}:${line}: missing path in code span -> ${p}`);
    }
  }
  return { problems, externals };
}

async function checkExternal({ rel, line, href }) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(href, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(10000) });
      if (res.status < 400 || res.status === 405 || res.status === 429) return null;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
  return `${rel}:${line}: unreachable external link -> ${href}`;
}

async function main() {
  const args = process.argv.slice(2);
  const ri = args.indexOf("--root");
  const root = path.resolve(ri >= 0 ? args[ri + 1] : path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
  const { problems, externals } = checkTree(root);
  if (args.includes("--external")) {
    const unique = [...new Map(externals.map((e) => [e.href, e])).values()];
    for (const e of unique) {
      const p = await checkExternal(e);
      if (p) problems.push(p);
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  for (const p of problems) console.error(p);
  console.log(problems.length ? `${problems.length} documentation problem(s)` : "Documentation links OK");
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
