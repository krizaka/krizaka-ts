import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, test } from "vitest";

import { checkOneVersion, readChangesets } from "../workspace-guard/one-version.js";

const FAMILY = [["@a/*"]];
const packages = (...versions) => versions.map((version, i) => ({ name: `@a/p${i}`, version }));
const changesets = (config = {}, waiting = false) => ({ fixed: FAMILY, ignore: [], waiting, ...config });

test("one group and one version: nothing to say, private packages left alone", () => {
  const manifests = [...packages("2.0.0", "2.0.0"), { name: "@a/site", version: "0.0.0", private: true }];
  assert.deepEqual(checkOneVersion(manifests, changesets()), []);
});

test("refuses a public package that no fixed group holds", () => {
  const manifests = [...packages("2.0.0", "2.0.0"), { name: "@b/alone", version: "2.0.0" }];
  assert.deepEqual(checkOneVersion(manifests, changesets()), [
    "@b/alone is outside the group: `fixed` of .changeset/config.json holds every public package",
  ]);
  assert.equal(checkOneVersion(packages("2.0.0", "2.0.0"), changesets({ fixed: [] })).length, 2);
});

test("refuses a second group, and a public package that is never released", () => {
  const two = changesets({ fixed: [["@a/p0"], ["@a/p1"]] });
  assert.deepEqual(checkOneVersion(packages("2.0.0", "2.0.0"), two), [
    "`fixed` of .changeset/config.json has 2 groups: one repository, one group",
  ]);
  const ignored = changesets({ ignore: ["@a/p1"] });
  assert.deepEqual(checkOneVersion(packages("2.0.0", "2.0.0"), ignored), [
    "@a/p1 is in `ignore` of .changeset/config.json: it would keep its version while the group moves",
  ]);
});

test("refuses two versions in the group, unless a changeset waits to align them", () => {
  const manifests = packages("2.0.0", "2.0.0", "0.3.0");
  assert.deepEqual(checkOneVersion(manifests, changesets()), [
    "the group carries 2 versions (0.3.0, 2.0.0) and no changeset waits to align them: run `pnpm changeset`",
  ]);
  assert.deepEqual(checkOneVersion(manifests, changesets({}, true)), []);
});

test("asks nothing of a workspace that publishes one package or has no changesets", () => {
  assert.deepEqual(checkOneVersion(packages("0.4.2"), changesets({ fixed: [] })), []);
  assert.deepEqual(checkOneVersion(packages("0.4.2", "1.0.0"), null), []);
});

const folders = [];
afterEach(() => folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true })));

/** A workspace on disk: `files` is `{ path: content }`. */
function workspace(files) {
  const root = mkdtempSync(join(tmpdir(), "one-version-"));
  folders.push(root);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), typeof content === "string" ? content : JSON.stringify(content));
  }
  return root;
}

test("a changeset waits when it names a package: the README and an empty changeset do not count", () => {
  const config = { ".changeset/config.json": { fixed: FAMILY }, ".changeset/README.md": "# Changesets\n" };
  const empty = { ...config, ".changeset/nothing.md": "---\n---\n\nNo release.\n" };
  assert.deepEqual(readChangesets(workspace(empty)), { fixed: FAMILY, ignore: [], waiting: false });
  const named = { ...empty, ".changeset/fix.md": '---\n"@a/p0": patch\n---\n\nA fix.\n' };
  assert.equal(readChangesets(workspace(named)).waiting, true);
  assert.equal(readChangesets(workspace({ "package.json": {} })), null);
});

test("the command refuses the workspace it is run in and names the package", () => {
  const bin = fileURLToPath(new URL("../bin/krizaka-workspace-guard.mjs", import.meta.url));
  const files = {
    "pnpm-workspace.yaml": 'packages:\n  - "packages/*"\n',
    "packages/p0/package.json": { name: "@a/p0", version: "2.0.0" },
    "packages/p1/package.json": { name: "@a/p1", version: "2.0.0" },
    ".changeset/config.json": { fixed: [["@a/p0"]] },
  };
  const refused = spawnSync(process.execPath, [bin], { cwd: workspace(files), encoding: "utf8" });
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /@a\/p1 is outside the group/);
  const aligned = { ...files, ".changeset/config.json": { fixed: FAMILY } };
  assert.equal(spawnSync(process.execPath, [bin], { cwd: workspace(aligned) }).status, 0);
});
