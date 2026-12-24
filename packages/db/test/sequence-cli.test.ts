import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { runMigrationsCheck } from "../src/sequence-cli";

const fixture = (name: string) => join(import.meta.dirname, "fixtures", "migrations", name);

async function run(args: string[], stdin = "") {
  const lines: string[] = [];
  const code = await runMigrationsCheck(args, {
    print: (line) => lines.push(line),
    stdin: () => Promise.resolve(stdin),
  });
  return { code, output: lines.join("\n") };
}

function appliedFile(lines: string[]): string {
  const file = join(mkdtempSync(join(tmpdir(), "krizaka-migrations-")), "applied.txt");
  writeFileSync(file, `${lines.join("\n")}\n`);
  return file;
}

describe("krizaka-migrations check, in lint", () => {
  it("passes a folder numbered once each", async () => {
    expect(await run(["check", fixture("clean")])).toEqual({
      code: 0,
      output: "krizaka-migrations: 3 migrations, numbering ok",
    });
  });

  it("fails on two files with the same number, naming both", async () => {
    const { code, output } = await run(["check", fixture("duplicate")]);
    expect(code).toBe(1);
    expect(output).toContain("0038 is taken by 0038_invoices, 0038_payments");
  });

  it("fails on a hole in the numbering", async () => {
    const { code, output } = await run(["check", fixture("gap")]);
    expect(code).toBe(1);
    expect(output).toContain("0003 is missing");
    expect(output).toContain("0004 is missing");
  });

  it("fails on a file without a number", async () => {
    const { code, output } = await run(["check", fixture("unnumbered")]);
    expect(code).toBe(1);
    expect(output).toContain("hotfix has no number");
  });

  it("says how to call it when the folder is missing or unknown", async () => {
    expect((await run([])).code).toBe(2);
    expect((await run(["check"])).code).toBe(2);
    expect((await run(["check", fixture("nowhere")])).code).toBe(2);
    expect((await run(["check", fixture("clean"), "--applied"])).code).toBe(2);
  });

  it("says so when the folder's journal is not drizzle's, rather than passing", async () => {
    const { code, output } = await run(["check", fixture("foreign-journal"), "--applied", "-"], "1\n");
    expect(code).toBe(2);
    expect(output).toContain("DB_BAD_JOURNAL");
  });

  it("says so when the journal is not JSON", async () => {
    const dir = mkdtempSync(join(tmpdir(), "krizaka-migrations-"));
    mkdirSync(join(dir, "meta"));
    writeFileSync(join(dir, "0001_baseline.sql"), "SELECT 1;\n");
    writeFileSync(join(dir, "meta", "_journal.json"), '{ "entries": ');
    expect((await run(["check", dir, "--applied", "-"], "1\n")).code).toBe(2);
  });
});

describe("krizaka-migrations check --applied, after a deploy", () => {
  it("passes when the drizzle journal of the database holds every migration of the folder", async () => {
    const applied = appliedFile(["1793495125693", "1794728008262", "1795000000000"]);
    expect((await run(["check", fixture("clean"), "--applied", applied])).code).toBe(0);
  });

  it("fails on a migration of the folder the database never applied, naming it", async () => {
    const applied = appliedFile(["1793495125693", "1795000000000"]);
    const { code, output } = await run(["check", fixture("clean"), "--applied", applied]);
    expect(code).toBe(1);
    expect(output).toContain("pending: 0001_shop");
  });

  it("reads the applied versions from stdin with `-` (a history table without a journal file)", async () => {
    expect((await run(["check", fixture("plain"), "--applied", "-"], "0001_baseline\n0002_shop\n")).code).toBe(0);
    const { code, output } = await run(["check", fixture("plain"), "--applied", "-"], "0001_baseline\n");
    expect(code).toBe(1);
    expect(output).toContain("pending: 0002_shop");
  });

  it("refuses to pass an empty journal: a database that ran nothing is pending everything", async () => {
    const { code, output } = await run(["check", fixture("plain"), "--applied", "-"], "");
    expect(code).toBe(1);
    expect(output).toContain("pending: 0001_baseline, 0002_shop");
  });
});

describe("the package", () => {
  it("ships krizaka-migrations as a bin that runs this check from the build", () => {
    const root = join(import.meta.dirname, "..");
    const pkg: unknown = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    expect(pkg).toMatchObject({
      bin: { "krizaka-migrations": "./bin/krizaka-migrations.mjs" },
      files: expect.arrayContaining(["bin", "dist"]),
    });
    const bin = join(root, "bin", "krizaka-migrations.mjs");
    expect(existsSync(bin)).toBe(true);
    expect(readFileSync(bin, "utf8")).toContain('from "../dist/sequence-cli.js"');
    expect(readFileSync(join(root, "tsup.config.ts"), "utf8")).toContain('"sequence-cli": "src/sequence-cli.ts"');
  });
});
