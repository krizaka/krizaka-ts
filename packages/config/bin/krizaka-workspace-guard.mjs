#!/usr/bin/env node
// krizaka-workspace-guard: fails when a package of the pnpm workspace depends on another package of the same workspace through a
// registry range instead of `workspace:` (krizaka/.github#388), or when a public package leaves the one version of its repository
// (krizaka-internal#8352). It checks the workspace it is run in (the working directory, the repository root): it takes no path, so
// nothing outside the project is ever read.
import { checkOneVersion, readChangesets } from "../workspace-guard/one-version.js";
import { checkWorkspaceRanges, readManifests } from "../workspace-guard/workspace-guard.js";

const root = process.cwd();
const manifests = readManifests(root);
const findings = [
  { what: "dependency(ies) of the workspace without `workspace:`", bad: checkWorkspaceRanges(manifests) },
  {
    what: "reason(s) why this repository does not have one version",
    bad: checkOneVersion(manifests, readChangesets(root)),
  },
].filter(({ bad }) => bad.length > 0);

for (const { what, bad } of findings) {
  console.error(`krizaka-workspace-guard: ${bad.length} ${what}:\n${bad.map((b) => "  " + b).join("\n")}`);
}
if (findings.length > 0) process.exit(1);
console.log(
  `krizaka-workspace-guard: ${manifests.length} workspace package(s), every internal dependency uses workspace:, one version per repository`,
);
