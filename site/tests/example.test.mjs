import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { linesOf, TEST } from "../scripts/gen-example.mjs";

/* The example of the home is a test's own lines (krizaka-internal#8137): read at build from the test's file, linked at the commit being
   built, never copied by hand. */
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the example is the test's own lines", () => {
  const example = JSON.parse(read("lib/generated/example.json"));
  const file = read(`../${TEST.path}`).split("\n");
  const own = file.slice(example.first - 1, example.last);
  assert.deepEqual(
    own.map((line) => line.trim()),
    example.code.split("\n").map((line) => line.trim()),
  );
  assert.equal(file[example.first - 2].trim(), `it("${TEST.title}", async () => {`, "from the first line of the test");
  assert.equal(file[example.last].trim(), "});", "to its last one");
  assert.match(example.code, /^const fake = fakeConnection\(\);/);
  assert.match(example.code, /expect\(fake\.log\)\.toEqual\(\["BEGIN", "SELECT 1", "COMMIT"\]\);/);
  // The link leads to those lines at the commit being built (after a commit, `npm run gen` first).
  const head = execFileSync("/usr/bin/git", ["-C", import.meta.dirname, "rev-parse", "HEAD"], { encoding: "utf8" });
  assert.equal(example.commit, head.trim());
  const home = read("app/components/Home.tsx");
  const link = "/blob/${example.commit}/${example.path}#L${example.first}-L${example.last}";
  assert.ok(home.includes(link), "the link to the lines");
  assert.doesNotMatch(home + read("messages/en.json"), /fakeConnection|SELECT 1/, "no copy of the lines");
});

test("a test that moves, ends nowhere or is empty stops the build", () => {
  const source = [
    'describe("d", () => {',
    '  it("kept", async () => {',
    "    const a = 1;",
    "",
    "    use(a, () => {",
    "    });",
    "  });",
    '  it("empty", async () => {',
    "  });",
    '  it("open", async () => {',
  ].join("\n");
  assert.deepEqual(linesOf(source, "kept"), { code: "const a = 1;\n\nuse(a, () => {\n});", first: 3, last: 6 });
  assert.throws(() => linesOf(source, "renamed"), /moved or was renamed/);
  assert.throws(() => linesOf(source, "empty"), /is empty/);
  assert.throws(() => linesOf(source, "open"), /does not end/);
});
