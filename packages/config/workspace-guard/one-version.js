// One repository, one version (ORG-042, krizaka-internal#8352): the public packages of a workspace released with Changesets are one
// `fixed` group. A package outside it would keep a number of its own, and nobody could say which versions go together.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

const CONFIG = ".changeset/config.json";

/**
 * What the guard needs of `.changeset/`; `waiting`: a changeset that names a package has not been released yet.
 * @typedef {{ fixed: string[][], ignore: string[], waiting: boolean }} Changesets
 */

/**
 * Does the text of a changeset release a package? An empty one (`changeset add --empty`) releases none.
 * @param {string} text
 * @returns {boolean}
 */
function namesAPackage(text) {
  const releases = parse(text.split(/^---$/m)[1] ?? "");
  return Object.keys(releases ?? {}).length > 0;
}

/**
 * The Changesets settings of a repository, or null when it does not use them.
 * @param {string} root
 * @returns {Changesets | null}
 */
export function readChangesets(root) {
  const folder = join(root, ".changeset");
  if (!existsSync(join(root, CONFIG))) return null;
  const { fixed = [], ignore = [] } = JSON.parse(readFileSync(join(root, CONFIG), "utf8"));
  const notes = readdirSync(folder).filter((name) => name.endsWith(".md") && name !== "README.md");
  return { fixed, ignore, waiting: notes.some((name) => namesAPackage(readFileSync(join(folder, name), "utf8"))) };
}

/**
 * Does a pattern of the config hold a package? A name, or a prefix that ends with `*` (`@krizaka/*`).
 * @param {string} name
 * @returns {(pattern: string) => boolean}
 */
const holds = (name) => (pattern) => (pattern.endsWith("*") ? name.startsWith(pattern.slice(0, -1)) : pattern === name);

/**
 * What keeps the public packages of a workspace from being one group with one version. Fewer than two public packages, or no
 * Changesets: nothing to align.
 * @param {Array<Record<string, any>>} manifests
 * @param {Changesets | null} changesets
 * @returns {string[]}
 */
export function checkOneVersion(manifests, changesets) {
  const published = manifests.filter((m) => m.name && m.version && !m.private);
  if (changesets === null || published.length < 2) return [];
  const { fixed, ignore, waiting } = changesets;
  const names = published.map((m) => m.name);
  const outside = names
    .filter((name) => !fixed.flat().some(holds(name)))
    .map((name) => `${name} is outside the group: \`fixed\` of ${CONFIG} holds every public package`);
  const kept = names
    .filter((name) => ignore.some(holds(name)))
    .map((name) => `${name} is in \`ignore\` of ${CONFIG}: it would keep its version while the group moves`);
  const groups =
    fixed.length > 1 ? [`\`fixed\` of ${CONFIG} has ${fixed.length} groups: one repository, one group`] : [];
  const versions = [...new Set(published.map((m) => m.version))].sort((a, b) => a.localeCompare(b, "en"));
  const apart =
    versions.length > 1 && !waiting
      ? [
          `the group carries ${versions.length} versions (${versions.join(", ")}) and no changeset waits to align them: run \`pnpm changeset\``,
        ]
      : [];
  return [...outside, ...kept, ...groups, ...apart];
}
