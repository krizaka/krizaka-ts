// One repository, one version (ORG-042, krizaka-internal#8352): what `krizaka-workspace-guard` refuses in `pnpm lint`, asked of this repository.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { describe, it } from "vitest";
import { checkOneVersion, readChangesets } from "../packages/config/workspace-guard/one-version.js";
import { readManifests } from "../packages/config/workspace-guard/workspace-guard.js";

const root = fileURLToPath(new URL("..", import.meta.url));

describe("one repository, one version", () => {
  it("every public package of krizaka-ts is in the one group", () => {
    const changesets = readChangesets(root);
    assert.deepEqual(
      changesets.fixed,
      [["@krizaka/*"]],
      "a pattern, so a new package is in the group from its first day",
    );
    assert.deepEqual(checkOneVersion(readManifests(root), changesets), []);
  });
});
