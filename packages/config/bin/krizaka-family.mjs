#!/usr/bin/env node
// krizaka-family: the steps of a release around `pnpm publish`, for a repository whose packages share one version (krizaka-internal#8354).
//   waiting [--all]                    what is still to release, as {"<name>":"<version>"} (the whole family, or nothing); also the step output `packages`
//   on-npm <json> [--published <file>] waits until npm serves them; <file>: pnpm's report, whose packages must all be in the list
//   left <json>                        after a publish that failed: what is on npm, what remains, how to go on
//   release <json>                     the GitHub release v<version> of the family (GH_TOKEN)
import { appendFileSync, existsSync, readFileSync } from "node:fs";

import { github, releaseOnGitHub } from "../family/github-release.js";
import { familyNotes, familyVersion } from "../family/notes.js";
import { onNpm, readNpm, unlisted, waitForNpm } from "../family/on-npm.js";
import { isWaiting, packageTags, publicVersions } from "../family/waiting.js";
import { readManifests, readPackages } from "../workspace-guard/workspace-guard.js";

const { GH_TOKEN = "", GITHUB_OUTPUT, GITHUB_REPOSITORY = "", GITHUB_SHA = "" } = process.env;
const root = process.cwd();
/** @typedef {import("../family/waiting.js").Versions} Versions */

const lines = (/** @type {string[]} */ ids) => ids.map((id) => `  ${id}`).join("\n");

/** @param {string | undefined} flag */
function waiting(flag) {
  const versions = publicVersions(readManifests(root));
  const release = flag === "--all" || isWaiting(versions, packageTags(root));
  const packages = release ? JSON.stringify(versions) : "";
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `packages=${packages}\n`);
  console.log(packages);
}

/**
 * @param {Versions} versions
 * @param {string} [flag]
 * @param {string} [file]
 */
async function served(versions, flag, file = "") {
  const taken = flag === "--published" ? JSON.parse(readFileSync(file, "utf8")).publishedPackages : [];
  const unheard = unlisted(versions, taken);
  if (unheard.length > 0) throw new Error(`published, but not in the list to announce:\n${lines(unheard)}`);
  if (Object.keys(versions).length === 0) throw new Error("the list to announce is empty");
  const missing = await waitForNpm(versions);
  if (missing.length > 0) throw new Error(`npm still does not serve:\n${lines(missing)}`);
  for (const { name, version } of taken) {
    const publication = await readNpm(name, version);
    if (publication?.trusted === false)
      console.log(`::warning::${name} was published with NPM_TOKEN: declare its trusted publisher on npmjs.com`);
  }
  console.log(`npm serves the ${Object.keys(versions).length} package(s)`);
}

/** @param {Versions} versions */
async function left(versions) {
  const { out, missing } = await onNpm(versions, readNpm);
  console.log(`on npm (${out.length}):\n${lines(out)}\nnot yet (${missing.length}):\n${lines(missing)}`);
  console.log(
    "Every package that is out can be installed: those it needs went first. The next push to main publishes the rest, or, once npm " +
      `accepts again (an E429 can last for hours):\n  gh workflow run release.yml -R ${GITHUB_REPOSITORY}`,
  );
}

/** @param {Versions} versions */
async function release(versions) {
  const version = familyVersion(versions);
  if (version === null) return console.log("the packages carry several versions: no GitHub release for the family");
  const changelogs = readPackages(root)
    .filter(({ manifest }) => versions[manifest.name] !== undefined)
    .map(({ folder, manifest }) => [manifest.name, `${root}/${folder}/CHANGELOG.md`])
    .map(([name, file]) => [name, existsSync(file) ? readFileSync(file, "utf8") : ""]);
  const notes = familyNotes(version, Object.fromEntries(changelogs));
  const result = await releaseOnGitHub(
    { repository: GITHUB_REPOSITORY, version, commit: GITHUB_SHA, notes },
    github(GH_TOKEN),
  );
  console.log(`release v${version}: ${result}`);
}

const [command = "", first, ...rest] = process.argv.slice(2);
const versions = () => JSON.parse(first || "{}");
const commands = new Map([
  ["waiting", async () => waiting(first)],
  ["on-npm", () => served(versions(), ...rest)],
  ["left", () => left(versions())],
  ["release", () => release(versions())],
]);
const run = commands.get(command);
if (run === undefined) {
  console.error(
    "usage: krizaka-family waiting [--all] | on-npm <json> [--published <file>] | left <json> | release <json>",
  );
  process.exit(2);
}
try {
  await run();
} catch (error) {
  console.error(`krizaka-family ${command}: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
