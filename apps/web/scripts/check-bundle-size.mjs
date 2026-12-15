// Bundle-size budget for the production build. Run after `pnpm build` (`pnpm size`).
// Limits are gzip kB and sit ~15 % above the current build, so a real regression fails CI
// while normal feature work does not. Raise a limit only with a reason in the PR.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const DIST_ASSETS = fileURLToPath(new URL("../dist/assets/", import.meta.url));
const BUDGET_KB = {
  entry: 135, // the `index-*.js` chunk loaded on first paint
  chunk: 26, // any lazy-loaded screen chunk
  totalJs: 290, // every JS chunk together
  css: 14,
};

const gzipKb = (file) => gzipSync(readFileSync(join(DIST_ASSETS, file))).length / 1024;

const files = readdirSync(DIST_ASSETS);
const js = files.filter((file) => file.endsWith(".js"));
const failures = [];
const check = (label, valueKb, limitKb) => {
  const status = valueKb <= limitKb ? "ok  " : "FAIL";
  console.log(`${status} ${label}: ${valueKb.toFixed(1)} kB gzip (budget ${limitKb} kB)`);
  if (valueKb > limitKb) failures.push(label);
};

for (const file of js) {
  const kind = file.startsWith("index-") ? "entry" : "chunk";
  check(`${kind} ${file}`, gzipKb(file), BUDGET_KB[kind]);
}
check(
  "total JS",
  js.reduce((sum, file) => sum + gzipKb(file), 0),
  BUDGET_KB.totalJs,
);
for (const file of files.filter((name) => name.endsWith(".css"))) {
  check(`css ${file}`, gzipKb(file), BUDGET_KB.css);
}

if (failures.length > 0) {
  console.error(`\nBundle budget exceeded: ${failures.join(", ")}`);
  process.exit(1);
}
