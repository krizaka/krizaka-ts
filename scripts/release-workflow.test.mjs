// The Release workflow checks the packages before it publishes. `turbo run check` runs every package's own `check` script,
// which ends with a build that deletes `dist/`: a package under test lost the dist of the workspace package it imports
// ("Failed to resolve entry for package @krizaka/db", run 40039950746). The gate builds first, then runs the same lint,
// typecheck and test as CI.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// the commands only: comments may name what they forbid
const release = readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8")
  .split("\n")
  .filter((line) => !line.trim().startsWith("#"))
  .join("\n");

describe("release.yml", () => {
  it("does not run the packages' own `check` scripts in parallel (their builds delete dist under the others' tests)", () => {
    expect(release).not.toMatch(/turbo run check/);
  });
  it("builds the workspace first, then runs the CI checks", () => {
    expect(release).toMatch(/pnpm run build\s*&&\s*pnpm run check/);
  });
});

describe("release.yml version step", () => {
  it("updates the lockfile with the version bump, so the next frozen install passes", () => {
    // the action runs version-script without a shell: one npm script, never `&&` in the workflow
    expect(release).toMatch(/version-script:\s*pnpm run version-packages\b/);
    expect(release).not.toMatch(/version-script:[^\n]*&&/);
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(pkg.scripts["version-packages"]).toBe("changeset version && pnpm install --lockfile-only");
  });
});

// A job without `timeout-minutes` runs for six hours when a step hangs; the org's workflow test (zizmor/pins) and the
// Scorecard job both ask for a bound. Every job of our own runner workflows carries one.
describe("workflows", () => {
  it("every job that runs on a runner has timeout-minutes (a hung step never holds a runner for six hours)", () => {
    const dir = new URL("../.github/workflows/", import.meta.url);
    const missing = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".yml"))) {
      const text = readFileSync(new URL(file, dir), "utf8");
      const jobs = text.split(/^jobs:\s*$/m)[1] ?? "";
      for (const block of jobs.split(/^ {2}(?=[\w-]+:\s*$)/m).slice(1)) {
        if (/^\s+runs-on:/m.test(block) && !/^\s+timeout-minutes:/m.test(block)) {
          missing.push(`${file}: ${block.split(":")[0]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});

/** The steps of the release job, in order. */
const steps = parse(readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8")).jobs.release
  .steps;
const at = (text) => {
  const index = steps.findIndex((step) => `${step.uses ?? ""} ${step.run ?? ""}`.includes(text));
  expect(index, `a step with « ${text} »`).toBeGreaterThanOrEqual(0);
  return index;
};
const LIST = "steps.release.outputs.packages";

describe("a published version is always announced (krizaka-internal#8372)", () => {
  it("reads what to release from the repository's own step, and nothing from the changesets action", () => {
    expect(steps[at("krizaka-family waiting")].id).toBe("release");
    // the action v2 renamed `publishedPackages`: GitHub reads an unknown output as an empty text, without an error
    expect(release).not.toMatch(/steps\.changesets/);
    const own = new Set(steps.map((step) => step.id).filter(Boolean));
    const read = [...release.matchAll(/steps\.([\w-]+)\./g)].map((match) => match[1]);
    expect(read.filter((id) => !own.has(id))).toEqual([]);
  });
  it("verifies, tells the consumers and updates the CDN with that one list, in this order", () => {
    const order = [
      "release:publish",
      "krizaka-family on-npm",
      "actions/dispatch-release@",
      "publish:cdn",
      "cdn-purge@",
    ];
    const found = order.map(at);
    expect(found).toEqual([...found].sort((a, b) => a - b));
    for (const index of found) expect(steps[index].if).toContain(`${LIST} != ''`);
    expect(steps[at("actions/dispatch-release@")].with.packages).toBe(`\${{ ${LIST} }}`);
  });
  it("pushes the tags after everything else, so that a run started again finishes a release that stopped", () => {
    const tags = at("git push origin --tags");
    for (const text of ["release:publish", "actions/dispatch-release@", "publish:cdn", "krizaka-family release"])
      expect(at(text)).toBeLessThan(tags);
  });
  it("fails when npm took a package the list does not name", () => {
    expect(steps[at("krizaka-family on-npm")].run).toContain("--published pnpm-publish-summary.json");
    expect(
      JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).scripts["release:publish"],
    ).toContain("--report-summary");
  });
  it("says what is out and what remains when the publish stops", () => {
    const step = steps[at("krizaka-family left")];
    expect(step.if).toBe("failure() && steps.publish.outcome == 'failure'");
    expect(steps[at("release:publish")].id).toBe("publish");
  });
});

describe("release.yml publish", () => {
  it("publishes by the identity of the workflow first; the token is only for a package npm does not know yet", () => {
    const job = parse(readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8")).jobs.release;
    expect(job.permissions["id-token"]).toBe("write");
    expect(steps[at("release:publish")].env).toEqual({
      NPM_CONFIG_PROVENANCE: "true",
      NODE_AUTH_TOKEN: "${{ secrets.NPM_TOKEN }}",
    });
  });
  it("creates one GitHub release for the family: the action publishes nothing and creates none", () => {
    expect(at("krizaka-family release")).toBeGreaterThan(at("krizaka-family on-npm"));
    expect(steps[at("changesets/action@")].with).not.toHaveProperty("publish-script");
    expect(at("changesets/action@")).toBeGreaterThan(at("git push origin --tags"));
  });
  it("deprecates after the publish, idempotently, and never fails the run", () => {
    const step = steps[at("npm deprecate")];
    expect(at("npm deprecate")).toBeGreaterThan(at("release:publish"));
    expect(step.run).toMatch(/npm view "@krizaka\/config@0\.9\.0" deprecated/);
    expect(step.run).toMatch(/npm deprecate [^\n]*\|\| echo "::warning::/);
  });
});
