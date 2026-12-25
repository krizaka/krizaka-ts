#!/usr/bin/env node
/* The example of the home: the lines of one test of @krizaka/db, read from the test's own file, with their place in it and the commit
   being built, so the page links to exactly what it shows. The build stops when the test moves or is renamed: the page never shows
   code that no test runs. Writes the git-ignored lib/generated/example.json. Usage: node scripts/gen-example.mjs */

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPOSITORY = join(SITE, "..");
// By its absolute path, never through `PATH`: the runners and a Mac both have it there (Sonar S4036).
const GIT = "/usr/bin/git";
export const TEST = {
  package: "@krizaka/db",
  path: "packages/db/test/transaction.test.ts",
  title: "commits when the work returns, and gives its result back",
};

/** The lines of a test's body without their indentation, with the numbers of the first and the last one in the file (from 1). */
export function linesOf(source, title) {
  const lines = source.split("\n");
  const start = lines.findIndex((line) => line.trim() === `it("${title}", async () => {`);
  if (start < 0) throw new Error(`gen-example: the test « ${title} » moved or was renamed`);
  const indent = lines[start].slice(0, lines[start].indexOf("it("));
  const end = lines.findIndex((line, index) => index > start && line === `${indent}});`);
  if (end < 0) throw new Error(`gen-example: the test « ${title} » does not end`);
  const body = lines.slice(start + 1, end);
  if (!body.join("").trim()) throw new Error(`gen-example: the test « ${title} » is empty`);
  return { code: body.map((line) => line.slice(indent.length + 2)).join("\n"), first: start + 2, last: end };
}

const builtCommit = () => execFileSync(GIT, ["-C", REPOSITORY, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const example = {
    ...linesOf(readFileSync(join(REPOSITORY, TEST.path), "utf8"), TEST.title),
    package: TEST.package,
    file: basename(TEST.path),
    path: TEST.path,
    commit: builtCommit(),
  };
  const out = join(SITE, "lib", "generated", "example.json");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(example, null, 2)}\n`);
  console.log(`gen-example: ${example.file} lines ${example.first} to ${example.last}`);
}
