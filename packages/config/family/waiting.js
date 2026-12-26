// What is still to release, read from git (krizaka-internal#8372). Each published version has its tag `<package>@<version>`, pushed as the
// LAST step of a release: a version without its tag was not published, or its consumers were not told. So a run started again finds the
// same answer, a later push finishes a release that stopped, and no output of an action has to be trusted.
import { execFileSync } from "node:child_process";

/** git from its fixed system path, never looked up in a PATH a job could have extended. */
const GIT = "/usr/bin/git";

/** @typedef {Record<string, string>} Versions the version of each package, by name */

/**
 * @param {Array<Record<string, any>>} manifests
 * @returns {Versions}
 */
export function publicVersions(manifests) {
  const published = manifests.filter((m) => m.name && m.version && !m.private);
  return Object.fromEntries(published.map((m) => [m.name, m.version]));
}

/**
 * Is a version still to release? A package that has no tag at all is new: its changeset releases it with the others.
 * @param {Versions} versions
 * @param {string[]} tags
 * @returns {boolean}
 */
export function isWaiting(versions, tags) {
  const done = new Set(tags);
  const known = new Set(tags.map((tag) => tag.slice(0, tag.lastIndexOf("@"))));
  return Object.entries(versions).some(([name, version]) => known.has(name) && !done.has(`${name}@${version}`));
}

/**
 * The tags `<package>@<version>` of the repository.
 * @param {string} root
 * @returns {string[]}
 */
export function packageTags(root) {
  const tags = execFileSync(GIT, ["tag", "--list", "*@*"], { cwd: root, encoding: "utf8" });
  return tags.split("\n").filter((tag) => tag.lastIndexOf("@") > 0);
}
