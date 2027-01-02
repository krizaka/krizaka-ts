// The known violations of dependency-cruiser, held so that they only shrink (krizaka-ui#612). An app that adopts the
// import rules late records what it already breaks in `.dependency-cruiser-known-violations.json` (the format of
// `depcruise-baseline`, read by `depcruise --ignore-known`); this module compares that file with a real run:
//   - a violation that is not recorded is new: refused (`depcruise --ignore-known` refuses it as well);
//   - a recorded violation that is gone is a gain: `update` removes it, `check` refuses to leave it recorded, so the
//     file cannot hide a regression later;
//   - a `layer-*` rule whose place matches no file guards nothing: refused, with its place, unless it is declared empty;
//   - `update` never adds a line. `init` writes the file once, when it does not exist (the adoption pull request).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** @type {{ EMPTY_ON_PURPOSE: string }} */
const { EMPTY_ON_PURPOSE } = createRequire(import.meta.url)("../dependency-cruiser.cjs");

export const KNOWN_FILE = ".dependency-cruiser-known-violations.json";
export const CONFIG_FILE = ".dependency-cruiser.cjs";

/** @typedef {{ type?: string, from: string, to: string, rule: { name: string, severity?: string }, cycle?: { name: string }[] }} Violation */

/** The identity of a violation, as depcruise matches it: the rule, the two ends, and the cycle's modules. @param {Violation} v */
export const keyOf = (v) => [v.rule.name, v.from, v.to, ...(v.cycle ?? []).map((step) => step.name)].join("\u0000");

/**
 * Compare the recorded violations with the current ones.
 * @param {Violation[]} known
 * @param {Violation[]} current
 */
export function compare(known, current) {
  const knownKeys = new Set(known.map(keyOf));
  const currentKeys = new Set(current.map(keyOf));
  return {
    added: current.filter((v) => !knownKeys.has(keyOf(v))),
    gone: known.filter((v) => !currentKeys.has(keyOf(v))),
  };
}

/** What `update` writes: the recorded violations that still happen. Never a new one. @param {Violation[]} known @param {Violation[]} current */
export const shrink = (known, current) => known.filter((v) => current.some((c) => keyOf(c) === keyOf(v)));

/** @param {Violation} v */
const describe = (v) => {
  const cycle = v.cycle ? ` (cycle: ${v.cycle.map((step) => step.name).join(" -> ")})` : "";
  return `${v.rule.name}: ${v.from} -> ${v.to}${cycle}`;
};

/**
 * The app's own dependency-cruiser first (its version is the one `depcruise` runs), then the one this package depends on.
 * dependency-cruiser is ESM-only and hides its bin from `exports`: walk up `node_modules` from the app, then resolve the entry.
 * @param {string} cwd
 */
function resolveDepcruise(cwd) {
  const bin = (/** @type {string} */ root) => join(root, "bin", "dependency-cruiser.mjs");
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    const candidate = bin(join(dir, "node_modules", "dependency-cruiser"));
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir) break;
  }
  let root = dirname(fileURLToPath(import.meta.resolve("dependency-cruiser")));
  while (!existsSync(bin(root)) && dirname(root) !== root) root = dirname(root);
  if (existsSync(bin(root))) return bin(root);
  throw new Error("dependency-cruiser is not installed here: add it to the devDependencies.");
}

/** @typedef {{ name: string, comment?: string, from: { path?: string, pathNot?: string } }} Rule */

/** It has the places of `layer-adapter-knows-no-route`, and needs no file inside a folder. */
const SAME_PLACES = "layer-adapter-inside-is-private";

/**
 * The `layer-*` rules whose place matches no file of the run: dependency-cruiser says nothing of them, and they are always green.
 * @param {Rule[]} rules
 * @param {string[]} files
 */
export const emptyLayers = (rules, files) =>
  rules
    .filter(
      (rule) =>
        rule.name.startsWith("layer-") && rule.name !== SAME_PLACES && !rule.comment?.includes(EMPTY_ON_PURPOSE),
    )
    .filter((rule) => !files.some((file) => watches(rule, file)))
    .map((rule) => `${rule.name}: ${rule.from.path} matches no file`);

/** @param {Rule} rule @param {string} file */
const watches = ({ from }, file) =>
  new RegExp(from.path ?? "").test(file) && !(from.pathNot && new RegExp(from.pathNot).test(file));

/**
 * Run dependency-cruiser without the known file: every violation, and the layers that match nothing.
 * @param {{ cwd: string, config: string, targets: string[] }} options
 * @returns {{ violations: Violation[], empty: string[] }}
 */
function cruise({ cwd, config, targets }) {
  const bin = resolveDepcruise(cwd);
  const run = spawnSync(process.execPath, [bin, ...targets, "--config", config, "--output-type", "json"], {
    cwd,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  try {
    const { modules, summary } = JSON.parse(run.stdout);
    return {
      // two places of one layer may hold the same file: it breaks the rule once
      violations: [...new Map(summary.violations.map((/** @type {Violation} */ v) => [keyOf(v), v])).values()],
      empty: emptyLayers(
        summary.ruleSetUsed?.forbidden ?? [],
        modules.map((/** @type {{ source: string }} */ module) => module.source),
      ),
    };
  } catch {
    throw new Error(`dependency-cruiser failed:\n${run.stderr || run.stdout}`);
  }
}

/** Every violation of a run without the known file. @param {{ cwd: string, config: string, targets: string[] }} options */
export const currentViolations = (options) => cruise(options).violations;

/** @param {string} file @returns {Violation[]} */
const readKnown = (file) => JSON.parse(readFileSync(file, "utf8"));
/** @param {string} file @param {Violation[]} violations */
const writeKnown = (file, violations) => writeFileSync(file, `${JSON.stringify(violations, null, 2)}\n`);

/**
 * `check` | `update` | `init`. Returns the exit code and the lines to print.
 * @param {"check" | "update" | "init"} command
 * @param {{ cwd?: string, config?: string, known?: string, targets: string[] }} options
 * @returns {{ code: number, lines: string[] }}
 */
export function runKnownViolations(
  command,
  { cwd = process.cwd(), config = CONFIG_FILE, known = KNOWN_FILE, targets },
) {
  const file = resolve(cwd, known);
  const { violations: current, empty } = cruise({ cwd, config, targets });
  if (empty.length > 0)
    return {
      code: 1,
      lines: [
        ...empty,
        'A layer that matches nothing guards nothing: say where it is in `layers`, or why it is empty (`{ empty: "reason" }`).',
      ],
    };
  if (command === "init") {
    if (existsSync(file))
      return { code: 1, lines: [`${known} exists: the baseline is written once. Use "update" to lower it.`] };
    writeKnown(file, current);
    return { code: 0, lines: [`${known}: ${current.length} known violations recorded. They only go down.`] };
  }
  const recorded = existsSync(file) ? readKnown(file) : [];
  const { added, gone } = compare(recorded, current);
  if (command === "update") {
    writeKnown(file, shrink(recorded, current));
    const lines = [`${known}: ${recorded.length} -> ${recorded.length - gone.length} known violations.`];
    if (added.length > 0) {
      lines.push(
        `${added.length} new violation(s) are NOT recorded (the baseline never grows). Fix them:`,
        ...added.map((v) => `  ${describe(v)}`),
      );
      return { code: 1, lines };
    }
    return { code: 0, lines };
  }
  const lines = [
    ...added.map((v) => `new: ${describe(v)}`),
    ...gone.map((v) => `fixed but still recorded: ${describe(v)}`),
  ];
  if (added.length > 0)
    lines.push("A new violation is never recorded: fix it (missing function? add it to the Krizaka package first).");
  if (gone.length > 0) lines.push(`Lock the gain: krizaka-known-violations update (${gone.length} fewer).`);
  if (lines.length === 0) lines.push(`${known}: ${recorded.length} known violations, none new, none fixed.`);
  return { code: added.length + gone.length > 0 ? 1 : 0, lines };
}
