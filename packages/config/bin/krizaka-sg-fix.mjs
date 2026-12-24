#!/usr/bin/env node

// The codemods: applies the `fix:` of the ast-grep rules (hand-written time arithmetic → @krizaka/time), then adds the
// `@krizaka/time` import to each file that now uses one. Behaviour is identical; run the tests after.
//   krizaka-sg-fix [paths…]     (default: the whole repository)
// Shipped by @krizaka/config as the `krizaka-sg-fix` bin: one source, no copy in the repositories. Dependency-free.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { localBin, SCAN_MAX_BUFFER, streamMatches } from "./krizaka-sg-ratchet.mjs";

export const TIME_HELPERS = ["hoursToMilliseconds", "minutesToMilliseconds", "differenceInMilliseconds"];
const TIME_PACKAGE = "@krizaka/time";
const TIME_IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']@krizaka\/time["'];?/;
const TYPESCRIPT_FILE = /\.(ts|tsx|mts)$/;
/** ast-grep exits 1 when it finds an error-severity match: any other code than 0 or this one is a failure. */
const SCAN_FOUND = 1;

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

/**
 * The TypeScript files `ast-grep scan --json=stream` has a fix for, once each and sorted: the files the codemod rewrites.
 * Read from ast-grep's own output, so the codemod needs no git and no other command from the PATH.
 * @param {string} stream
 * @returns {string[]}
 */
export function fixableFiles(stream) {
  const files = new Set();
  for (const { file, replacement } of streamMatches(stream)) {
    if (typeof file === "string" && typeof replacement === "string" && TYPESCRIPT_FILE.test(file)) files.add(file);
  }
  return [...files].sort((a, b) => a.localeCompare(b));
}

/**
 * Runs ast-grep with these arguments in the repository; refuses an error or any exit code but 0 and « found ».
 * @param {string} root
 * @param {string[]} args
 * @returns {string} its standard output
 */
function astGrep(root, args) {
  const run = spawnSync(localBin(root), args, { cwd: root, encoding: "utf8", maxBuffer: SCAN_MAX_BUFFER });
  if (run.error) throw run.error;
  if (run.status !== 0 && run.status !== SCAN_FOUND) {
    throw new Error(`sg-fix: ast-grep ${args[0]} failed (exit ${run.status ?? run.signal})\n${run.stderr}`);
  }
  return run.stdout;
}

function run() {
  const root = process.cwd();
  if (!existsSync(resolve(root, "sgconfig.yml"))) {
    console.log("sg-fix: no sgconfig.yml here, nothing to fix.");
    return;
  }
  const paths = process.argv.slice(2);
  const files = fixableFiles(astGrep(root, ["scan", "--json=stream", ...paths]));
  astGrep(root, ["scan", "--update-all", ...paths]);
  let touched = 0;
  for (const file of files) {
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
