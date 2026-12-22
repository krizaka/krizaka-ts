#!/usr/bin/env node

// The codemods: applies the `fix:` of the ast-grep rules (hand-written time arithmetic → @krizaka/time), then adds the
// `@krizaka/time` import to each file that now uses one. Behaviour is identical; run the tests after.
//   krizaka-sg-fix [paths…]     (default: the whole repository)
// Shipped by @krizaka/config as the `krizaka-sg-fix` bin: one source, no copy in the repositories. Dependency-free.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { localBin } from "./krizaka-sg-ratchet.mjs";

export const TIME_HELPERS = ["hoursToMilliseconds", "minutesToMilliseconds", "differenceInMilliseconds"];
const TIME_PACKAGE = "@krizaka/time";
const TIME_IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']@krizaka\/time["'];?/;

/**
 * Adds `import { … } from "@krizaka/time"` for the helpers a source uses without importing them.
 * @param {string} source
 * @returns {string}
 */
export function withTimeImports(source) {
  const existing = TIME_IMPORT.exec(source);
  const imported = new Set(
    (existing?.[1] ?? "")
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean),
  );
  const missing = TIME_HELPERS.filter(
    (name) => new RegExp(String.raw`\b${name}\(`).test(source) && !imported.has(name),
  );
  if (missing.length === 0) return source;
  const names = [...new Set([...imported, ...missing])].sort((a, b) => a.localeCompare(b));
  const line = `import { ${names.join(", ")} } from "${TIME_PACKAGE}";`;
  if (existing) return source.replace(existing[0], line);
  const last = [...source.matchAll(/^import[\s\S]*?from\s*["'][^"']+["'];?[ \t]*$/gm)].at(-1);
  if (!last) return `${line}\n${source}`;
  const end = (last.index ?? 0) + last[0].length;
  return `${source.slice(0, end)}\n${line}${source.slice(end)}`;
}

function run() {
  const root = process.cwd();
  if (!existsSync(resolve(root, "sgconfig.yml"))) {
    console.log("sg-fix: no sgconfig.yml here, nothing to fix.");
    return;
  }
  const paths = process.argv.slice(2);
  const scan = spawnSync(localBin(root), ["scan", "--update-all", ...paths], { cwd: root, encoding: "utf8" });
  if (scan.error) throw scan.error;
  const changed = spawnSync("git", ["diff", "--name-only"], { cwd: root, encoding: "utf8" }).stdout.split("\n");
  let touched = 0;
  for (const file of changed.filter((f) => /\.(ts|tsx|mts)$/.test(f))) {
    const path = resolve(root, file);
    const source = readFileSync(path, "utf8");
    const next = withTimeImports(source);
    if (next !== source) {
      writeFileSync(path, next);
      touched += 1;
    }
  }
  console.log(`sg-fix: ${touched} file(s) got a ${TIME_PACKAGE} import. Now: pnpm run lint && pnpm test.`);
}

if (process.argv[1] && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))) run();
