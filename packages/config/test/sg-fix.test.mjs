import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, it } from "vitest";

import { fixableFiles, withTimeImports } from "../bin/krizaka-sg-fix.mjs";

const bin = fileURLToPath(new URL("../bin/krizaka-sg-fix.mjs", import.meta.url));
const core = fileURLToPath(new URL("../ast-grep/core/", import.meta.url));
const astGrep = realpathSync(fileURLToPath(new URL("../node_modules/@ast-grep/cli/ast-grep", import.meta.url)));
const RULES = [
  "no-hand-ms-hours",
  "no-hand-ms-days",
  "no-hand-ms-minutes",
  "no-hand-ms-one-hour",
  "no-get-time-difference",
];

describe("sg-fix", () => {
  it("adds the import from @krizaka/time", () => {
    const out = withTimeImports('import { a } from "./a";\nconst ttl = hoursToMilliseconds(n);\n');
    assert.match(out, /import \{ hoursToMilliseconds \} from "@krizaka\/time";/);
    assert.ok(!out.includes("date-fns"));
  });

  it("merges into an existing @krizaka/time import and sorts the names", () => {
    const out = withTimeImports(
      'import { isAfter } from "@krizaka/time";\nminutesToMilliseconds(1); hoursToMilliseconds(1);\n',
    );
    assert.match(out, /import \{ hoursToMilliseconds, isAfter, minutesToMilliseconds \} from "@krizaka\/time";/);
  });

  it("leaves a source that already imports what it uses", () => {
    const source = 'import { hoursToMilliseconds } from "@krizaka/time";\nhoursToMilliseconds(1);\n';
    assert.equal(withTimeImports(source), source);
  });

  it("no rule names date-fns", () => {
    for (const id of RULES) {
      assert.ok(readdirSync(core).includes(`${id}.yml`), id);
      assert.ok(!readFileSync(join(core, `${id}.yml`), "utf8").includes("date-fns"), id);
    }
  });

  it("names @krizaka/time in every fix message", () => {
    for (const id of RULES) assert.match(readFileSync(join(core, `${id}.yml`), "utf8"), /@krizaka\/time/);
  });

  it("lists each TypeScript file ast-grep has a fix for, once, from its own JSON stream", () => {
    const stream = [
      '{"file":"src/b.ts","ruleId":"no-hand-ms-hours","replacement":"hoursToMilliseconds(n)"}',
      '{"file":"src/a.tsx","ruleId":"no-hand-ms-minutes","replacement":"minutesToMilliseconds(n)"}',
      '{"file":"src/b.ts","ruleId":"no-hand-ms-days","replacement":"daysToMilliseconds(n)"}',
      '{"file":"src/c.ts","ruleId":"no-env-read"}',
      '{"file":"README.md","ruleId":"no-hand-ms-hours","replacement":"hoursToMilliseconds(n)"}',
      "",
      "not json",
    ].join("\n");
    assert.deepEqual(fixableFiles(stream), ["src/a.tsx", "src/b.ts"]);
  });

  it("fixes and imports from @krizaka/time in a folder that is not a git repository", () => {
    const dir = mkdtempSync(join(tmpdir(), "sg-fix-"));
    try {
      mkdirSync(join(dir, "rules"));
      copyFileSync(join(core, "no-hand-ms-hours.yml"), join(dir, "rules", "no-hand-ms-hours.yml"));
      writeFileSync(join(dir, "sgconfig.yml"), 'ruleDirs:\n  - rules\nlanguageGlobs:\n  Tsx: ["*.ts"]\n');
      mkdirSync(join(dir, "node_modules", ".bin"), { recursive: true });
      symlinkSync(astGrep, join(dir, "node_modules", ".bin", "ast-grep"));
      mkdirSync(join(dir, "src"));
      writeFileSync(join(dir, "src", "ttl.ts"), "export const ttl = (n: number) => n * 60 * 60 * 1000;\n");
      const run = spawnSync(process.execPath, [bin], { cwd: dir, encoding: "utf8" });
      assert.equal(run.status, 0, run.stderr);
      const out = readFileSync(join(dir, "src", "ttl.ts"), "utf8");
      assert.match(out, /^import \{ hoursToMilliseconds \} from "@krizaka\/time";$/m);
      assert.match(out, /hoursToMilliseconds\(n\)/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("exits 0 in a repository without scripts/sg-ratchet.mjs", () => {
    const dir = mkdtempSync(join(tmpdir(), "sg-fix-"));
    try {
      const run = spawnSync("node", [bin], { cwd: dir, encoding: "utf8" });
      assert.equal(run.status, 0, run.stderr);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
