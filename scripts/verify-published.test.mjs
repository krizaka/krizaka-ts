import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseLog, parsePublished, unreported, waitForPackages } from "./verify-published.mjs";

const pkgs = parsePublished(
  '[{"name":"@krizaka/storage","version":"0.3.1"},{"name":"@krizaka/settings","version":"0.5.0"}]',
);
const noSleep = { sleep: async () => {} };

describe("verify-published", () => {
  it("parses the action output, empty when nothing published", () => {
    expect(pkgs).toHaveLength(2);
    expect(parsePublished("")).toEqual([]);
  });
  it("returns nothing missing once every package is visible, after some retries", async () => {
    let calls = 0;
    const visible = async () => ++calls > 3;
    expect(await waitForPackages(pkgs, visible, noSleep)).toEqual([]);
  });
  it("names the packages still missing when the retries run out", async () => {
    const visible = async (name) => name !== "@krizaka/storage";
    expect(await waitForPackages(pkgs, visible, noSleep)).toEqual([{ name: "@krizaka/storage", version: "0.3.1" }]);
  });
});

describe("release.yml guard", () => {
  it("verifies on npm what the changesets step published", () => {
    const yml = readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8");
    expect(yml).toMatch(/scripts\/verify-published\.mjs/);
    expect(yml).toMatch(/steps\.changesets\.outputs\.publishedPackages/);
  });
});

describe("--expect-from-log (krizaka-internal#2399)", () => {
  const log = "building\nNew tag: @krizaka/storage@0.3.1\nNew tag: unscoped@1.0.0\n";
  it("reads the New tag lines of the publish log", () => {
    expect(parseLog(log)).toEqual([
      { name: "@krizaka/storage", version: "0.3.1" },
      { name: "unscoped", version: "1.0.0" },
    ]);
  });
  it("reports the logged packages absent from an empty list", () => {
    expect(unreported([], parseLog(log))).toHaveLength(2);
    expect(unreported(pkgs, parseLog("nothing"))).toEqual([]);
  });
  it("exits 1 saying the output was empty when the log names a package", () => {
    const dir = mkdtempSync(join(tmpdir(), "vp-"));
    const file = join(dir, "publish.log");
    writeFileSync(file, log);
    const script = fileURLToPath(new URL("./verify-published.mjs", import.meta.url));
    const run = spawnSync("node", [script, "", "--expect-from-log", file], { encoding: "utf8" });
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/publish output was empty/);
    const ok = spawnSync("node", [script, "", "--expect-from-log", join(dir, "absent.log")], { encoding: "utf8" });
    expect(ok.status).toBe(0);
  });
});
