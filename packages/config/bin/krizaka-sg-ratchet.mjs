#!/usr/bin/env node

// The ast-grep ratchet: runs `ast-grep scan` (rules/, sgconfig.yml), counts the violations per rule and refuses any
// increase against sg-ratchet.json. The counts only go down.
//   krizaka-sg-ratchet            check (CI, npm run lint)
//   krizaka-sg-ratchet --update   lower the recorded counts to the current ones (never raises one;
//                                          a rule that is new is recorded at its current count)
// Shipped by @krizaka/config as the `krizaka-sg-ratchet` bin: one source, no copy in the repositories (ADR-013).
// The rules are the ruleDirs of the repository's sgconfig.yml: the sets of the pack (node_modules/@krizaka/config/ast-grep/<set>)
// and its own `rules/`. Dependency-free.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const RATCHET_FILE = "sg-ratchet.json";
/** The JSON stream of a whole repository's scan can be large. */
export const SCAN_MAX_BUFFER = 256 * 1024 * 1024;

/**
 * The matches of `ast-grep scan --json=stream` output (one JSON object per line; other lines are skipped).
 * @param {string} stream
 * @returns {Array<{ ruleId?: unknown, file?: unknown, replacement?: unknown }>}
 */
export function streamMatches(stream) {
  return stream
    .split("\n")
    .map((line) => line.trim())
    .filter((text) => text.startsWith("{"))
    .map((text) => JSON.parse(text));
}

/**
 * Counts violations per rule from `ast-grep scan --json=stream` output.
 * @param {string} stream
 * @returns {Record<string, number>}
 */
export function countStream(stream) {
  /** @type {Record<string, number>} */
  const counts = {};
  for (const { ruleId } of streamMatches(stream)) {
    if (typeof ruleId === "string") counts[ruleId] = (counts[ruleId] ?? 0) + 1;
  }
  return counts;
}

/**
 * @param {Record<string, number>} recorded
 * @param {Record<string, number>} found violations per rule (a rule without violation is absent)
 * @param {string[]} ruleIds every rule that exists
 * @returns {{ ok: boolean, increased: string[], decreased: string[], unrecorded: string[], next: Record<string, number> }}
 */
export function compare(recorded, found, ruleIds) {
  const increased = [];
  const decreased = [];
  const unrecorded = [];
  /** @type {Record<string, number>} */
  const next = {};
  for (const id of [...ruleIds].sort((a, b) => a.localeCompare(b))) {
    const current = found[id] ?? 0;
    if (!(id in recorded)) {
      unrecorded.push(id);
      next[id] = current;
      continue;
    }
    if (current > recorded[id]) increased.push(id);
    if (current < recorded[id]) decreased.push(id);
    next[id] = Math.min(recorded[id], current);
  }
  return { ok: increased.length === 0 && unrecorded.length === 0, increased, decreased, unrecorded, next };
}

/**
 * The pinned ast-grep of the repository, or the one on the PATH.
 * @param {string} root
 * @returns {string}
 */
export function localBin(root) {
  const local = resolve(root, "node_modules/.bin/ast-grep");
  return existsSync(local) ? local : "ast-grep";
}

function run() {
  const root = process.cwd();
  const update = process.argv.includes("--update");
  const bin = localBin(root);
  const scan = spawnSync(bin, ["scan", "--json=stream"], { cwd: root, encoding: "utf8", maxBuffer: SCAN_MAX_BUFFER });
  if (scan.error || (scan.status !== 0 && scan.status !== 1)) {
    const reason = scan.error?.message ?? `exit ${scan.status}`;
    console.error(`sg-ratchet: ast-grep failed (${reason})\n${scan.stderr}`);
    process.exit(2);
  }
  const found = countStream(scan.stdout);
  const ruleIds = ruleIdsFromDir(root);
  const file = resolve(root, RATCHET_FILE);
  const recorded = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")).counters ?? {}) : {};
  const result = compare(recorded, found, ruleIds);

  for (const id of ruleIds) {
    const was = recorded[id];
    const now = found[id] ?? 0;
    console.log(`  ${id.padEnd(36)} ${String(now).padStart(4)}  (recorded ${was ?? "-"})`);
  }
  if (update) {
    if (result.increased.length > 0) {
      console.error(
        `sg-ratchet: ${result.increased.join(", ")} went up — fix the new violations; --update never raises a count.`,
      );
      process.exit(1);
    }
    writeFileSync(file, `${JSON.stringify({ counters: result.next }, null, 2)}\n`);
    console.log(`sg-ratchet: ${RATCHET_FILE} written.`);
    return;
  }
  if (result.unrecorded.length > 0) {
    console.error(
      `sg-ratchet: new rule(s) not in ${RATCHET_FILE}: ${result.unrecorded.join(", ")} — run \`npm run sg:ratchet:update\`.`,
    );
  }
  if (result.increased.length > 0) {
    console.error(
      `sg-ratchet: more violations than recorded for ${result.increased.join(", ")}. Run \`npx ast-grep scan\` to see them; fix them (the debt only goes down).`,
    );
  }
  if (!result.ok) process.exit(1);
  if (result.decreased.length > 0) {
    console.log(
      `sg-ratchet: ${result.decreased.join(", ")} went down — run \`npm run sg:ratchet:update\` to lock the gain.`,
    );
  }
  console.log("sg-ratchet: ok");
}

/**
 * The directories named by `ruleDirs:` in sgconfig.yml (paths relative to the file).
 * @param {string} root
 * @returns {string[]}
 */
export function ruleDirsFromConfig(root) {
  const file = resolve(root, "sgconfig.yml");
  if (!existsSync(file)) return [resolve(root, "rules")];
  const dirs = [];
  let inside = false;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (/^ruleDirs:\s*$/.test(line)) inside = true;
    else if (inside) {
      const m = line.match(/^\s+-\s+(\S+)\s*$/);
      if (m) dirs.push(resolve(root, m[1]));
      else if (!/^\s*(#.*)?$/.test(line)) inside = false;
    }
  }
  return dirs;
}

/**
 * Every rule id of the rule directories of sgconfig.yml.
 * @param {string} root
 * @returns {string[]}
 */
export function ruleIdsFromDir(root) {
  const ids = [];
  for (const dir of ruleDirsFromConfig(root)) {
    for (const name of readDirSafe(dir)) {
      if (!name.endsWith(".yml")) continue;
      const m = readFileSync(resolve(dir, name), "utf8").match(/^id:\s*(\S+)/m);
      if (m) ids.push(m[1]);
    }
  }
  return ids;
}

/** @param {string} dir */
function readDirSafe(dir) {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

if (process.argv[1] && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))) run();
