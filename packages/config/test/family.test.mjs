import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, test } from "vitest";

import { releaseOnGitHub } from "../family/github-release.js";
import { familyNotes, familyVersion } from "../family/notes.js";
import { onNpm, unlisted, waitForNpm } from "../family/on-npm.js";
import { isWaiting, publicVersions } from "../family/waiting.js";

const BIN = fileURLToPath(new URL("../bin/krizaka-family.mjs", import.meta.url));
const folders = [];
afterEach(() => folders.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** A git repository that holds these packages, and the tags of what was released. */
function repository(packages, tags = []) {
  const dir = mkdtempSync(join(tmpdir(), "family-"));
  folders.push(dir);
  writeFileSync(join(dir, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");
  for (const [name, manifest] of Object.entries(packages)) {
    const file = join(dir, "packages", name, "package.json");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ name: `@t/${name}`, ...manifest }));
  }
  const git = (...args) =>
    execFileSync("/usr/bin/git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: dir });
  git("init", "-q");
  git("-c", "core.hooksPath=/dev/null", "commit", "-qm", "state", "--allow-empty");
  tags.forEach((tag) => git("tag", tag));
  return dir;
}
const family = (dir, ...args) => {
  const env = { ...process.env, GITHUB_OUTPUT: "", GITHUB_REPOSITORY: "krizaka/demo" };
  return spawnSync("node", [BIN, ...args], { cwd: dir, encoding: "utf8", env });
};

test("the family is every public package, with its version", () => {
  const manifests = [
    { name: "@t/a", version: "2.0.0" },
    { name: "@t/site", version: "0.0.0", private: true },
    { name: "@t/none" },
  ];
  assert.deepEqual(publicVersions(manifests), { "@t/a": "2.0.0" });
});

test("a release waits when a package that was already released has a version without its tag", () => {
  assert.equal(isWaiting({ "@t/a": "1.0.1" }, ["@t/a@1.0.0"]), true);
  assert.equal(isWaiting({ "@t/a": "1.0.0" }, ["@t/a@1.0.0"]), false);
  assert.equal(isWaiting({ "@t/a": "1.0.0", "@t/new": "0.1.0" }, ["@t/a@1.0.0"]), false);
});

test("a release that was published and not announced is found again, whole, until its tags are pushed", () => {
  const packages = { a: { version: "1.1.0" }, b: { version: "0.2.0" } };
  const stopped = repository(packages, ["@t/a@1.0.0", "@t/b@0.2.0"]);
  assert.equal(family(stopped, "waiting").stdout, '{"@t/a":"1.1.0","@t/b":"0.2.0"}\n');
  assert.equal(family(stopped, "waiting").stdout, '{"@t/a":"1.1.0","@t/b":"0.2.0"}\n');
  const finished = repository(packages, ["@t/a@1.0.0", "@t/a@1.1.0", "@t/b@0.2.0"]);
  assert.equal(family(finished, "waiting").stdout, "\n");
  assert.equal(family(finished, "waiting", "--all").stdout, '{"@t/a":"1.1.0","@t/b":"0.2.0"}\n');
});

test("a package that npm took and the list does not name is found", () => {
  const taken = [{ name: "@t/a", version: "1.1.0" }];
  assert.deepEqual(unlisted({}, taken), ["@t/a@1.1.0"]);
  assert.deepEqual(unlisted({ "@t/a": "1.0.0" }, taken), ["@t/a@1.1.0"]);
  assert.deepEqual(unlisted({ "@t/a": "1.1.0" }, taken), []);
});

test("the run fails and names the package that was published when the list is empty", () => {
  const dir = repository({});
  writeFileSync(join(dir, "s.json"), JSON.stringify({ publishedPackages: [{ name: "@t/a", version: "1.1.0" }] }));
  const run = family(dir, "on-npm", "", "--published", "s.json");
  assert.equal(run.status, 1);
  assert.match(run.stderr, /@t\/a@1\.1\.0/);
  assert.match(family(dir, "on-npm", "").stderr, /the list to announce is empty/);
});

test("npm is asked again until it shows every version, or the time is spent", async () => {
  let asked = 0;
  const waits = [];
  const sleep = async (seconds) => void waits.push(seconds);
  const late = async () => (++asked > 3 ? { trusted: true } : null);
  assert.deepEqual(await waitForNpm({ a: "1.0.0" }, late, { sleep }), []);
  assert.deepEqual(waits, [5, 10, 20]);

  const never = async () => null;
  waits.length = 0;
  assert.deepEqual(await waitForNpm({ a: "1.0.0" }, never, { sleep, budget: 60 }), ["a@1.0.0"]);
  assert.equal(waits.reduce((sum, wait) => sum + wait, 0) >= 60, true);
});

test("what is out and what remains are both named", async () => {
  const read = async (name) => (name === "a" ? { trusted: true } : null);
  assert.deepEqual(await onNpm({ a: "2.0.0", b: "2.0.0" }, read), { out: ["a@2.0.0"], missing: ["b@2.0.0"] });
});

test("the family has a version when every package carries the same one", () => {
  assert.equal(familyVersion({ a: "2.0.0", b: "2.0.0" }), "2.0.0");
  assert.equal(familyVersion({ a: "2.0.0", b: "2.0.1" }), null);
});

const changelog = (...lines) => ["# @t/a", "", "## 2.0.1", "", ...lines, "", "## 2.0.0", "", "- old"].join("\n");

test("the notes keep what changed, once, with the packages it concerns", () => {
  const notes = familyNotes("2.0.1", {
    "@t/a": changelog("### Patch Changes", "", "- 1a2b3c4: A fix that", "  takes two lines."),
    "@t/b": changelog("### Patch Changes", "", "- 1a2b3c4: A fix that", "  takes two lines."),
    "@t/c": changelog("### Patch Changes", "", "- Updated dependencies [1a2b3c4]", "  - @t/a@2.0.1"),
    "@t/d": changelog("No changes in this release."),
    "@t/e": changelog("### Minor Changes", "", "- A new door."),
  });
  assert.equal(
    notes,
    [
      "## Minor Changes",
      "",
      "- A new door. (`@t/e`)",
      "",
      "## Patch Changes",
      "",
      "- 1a2b3c4: A fix that\n  takes two lines. (`@t/a`, `@t/b`)",
      "",
      "Every package carries 2.0.1: `@t/a`, `@t/b`, `@t/c`, `@t/d`, `@t/e`.",
      "",
    ].join("\n"),
  );
});

test("a family has one GitHub release, and a second run adds none", async () => {
  const tags = new Set();
  const asked = [];
  const call = async (path, body) => {
    asked.push(path);
    if (body === undefined) return tags.has(path.split("/").at(-1)) ? 200 : 404;
    tags.add(body.tag_name);
    return 201;
  };
  const release = { repository: "krizaka/demo", version: "2.0.0", commit: "abc", notes: "x" };
  assert.equal(await releaseOnGitHub(release, call), "created");
  assert.equal(await releaseOnGitHub(release, call), "exists");
  assert.deepEqual([...tags], ["v2.0.0"]);
  assert.equal(asked.length, 3);
  await assert.rejects(
    releaseOnGitHub(release, async (_path, body) => (body ? 422 : 404)),
    /422 to the release v2\.0\.0/,
  );
});

test("while the packages carry several versions, there is no family release", () => {
  const dir = repository({ a: { version: "1.0.0" }, b: { version: "0.2.0" } });
  const run = family(dir, "release", '{"@t/a":"1.0.0","@t/b":"0.2.0"}');
  assert.equal(run.status, 0);
  assert.match(run.stdout, /several versions/);
});

test("a command it does not know is refused with the ones it knows", () => {
  const run = family(repository({}), "publish");
  assert.equal(run.status, 2);
  assert.match(run.stderr, /waiting .*on-npm .*left .*release/);
});
