import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  absolutizeLinks,
  changelogBody,
  deleteStalePages,
  exportsOf,
  installTabs,
  mdxSafe,
  orderFromReadme,
  publicPackages,
  renderPage,
  sourceOfExport,
  withoutTitle,
} from "../scripts/packages-lib.mjs";

const messages = (hook = "One line.") => ({
  packages: { demo: { hook } },
  docs: {
    packages: "Packages",
    install: { title: "Install", subpaths: "Also: {paths}." },
    readmeNote: "Note",
    exports: { title: "Exports", lead: "{count} names.", name: "Name", kind: "Kind", summary: "What" },
    kinds: { function: "function", class: "class", const: "constant", type: "type", enum: "enum" },
    facts: {
      title: "Package",
      version: "Version",
      unpublished: "Not on npm",
      license: "Licence",
      node: "Node",
      dependencies: "Deps",
      peers: "Peers",
      none: "none",
      source: "Source",
    },
    changelog: { title: "Changelog", full: "Some entries are left out. Full changelog" },
  },
});
const pkg = {
  id: "demo",
  name: "@krizaka/demo",
  version: "1.2.3",
  license: "Apache-2.0",
  node: ">=22",
  dependencies: { "date-fns": "^4" },
  peerDependencies: {},
  exports: [{ name: "makeIt", kind: "function", summary: "Makes | it." }],
  subpaths: [],
  readme: "# @krizaka/demo\n\nHello {world} <b>.\n\n```ts\nconst a = { b: 1 } < 2;\n```\n",
  changelog: "# @krizaka/demo\n\n## 1.2.3\n\n### Minor Changes\n\n- abc1234: First <release>.\n",
};

test("MDX-unsafe characters are escaped in prose and left alone in code", () => {
  const out = mdxSafe("a {b} <c> `{d}` <https://x.y>\n```\n{e} <f>\n```");
  assert.match(out, /a \\\{b\\\} &lt;c> `\{d\}` <https:\/\/x\.y>/);
  assert.match(out, /\{e\} <f>/);
});

test("relative links become GitHub links, absolute ones stay", () => {
  const out = absolutizeLinks("[a](./src/x.ts) [b](https://z.io) [c](#top)", "auth");
  assert.match(out, /\(https:\/\/github\.com\/krizaka\/krizaka-ts\/blob\/main\/packages\/auth\/src\/x\.ts\)/);
  assert.match(out, /\(https:\/\/z\.io\)/);
  assert.match(out, /\(#top\)/);
});

test("the README's own title is dropped", () => assert.equal(withoutTitle("# T\n\nbody"), "body"));

test("the changelog loses commit hashes and keeps a heading per version", () => {
  const out = changelogBody(pkg.changelog);
  assert.match(out, /^### 1\.2\.3/);
  assert.match(out, /\*\*Minor changes\*\*|\*\*Minor Changes\*\*/i);
  assert.doesNotMatch(out, /abc1234/);
  assert.match(out, /&lt;release>/);
});

test("exports are read from the types: kind and first sentence", () => {
  const dir = mkdtempSync(join(tmpdir(), "kz-ts-"));
  writeFileSync(
    join(dir, "port.ts"),
    "/** A port. More text. */\nexport interface Port { a: 1 }\nexport class Boom extends Error {}\n",
  );
  writeFileSync(
    join(dir, "index.ts"),
    'export * from "./port";\n/** Builds it. */\nexport function build(): number { return 1; }\nexport const LIMIT = 3;\nexport const make = (a: number) => a;\nexport { type Port as Alias } from "./port";\n',
  );
  const found = Object.fromEntries(exportsOf(join(dir, "index.ts")).map((e) => [e.name, e]));
  assert.equal(found.build.kind, "function");
  assert.equal(found.build.summary, "Builds it.");
  assert.equal(found.LIMIT.kind, "const");
  assert.equal(found.make.kind, "function");
  assert.equal(found.Port.kind, "type");
  assert.equal(found.Port.summary, "A port.");
  assert.equal(found.Boom.kind, "class");
  assert.ok(found.Alias);
});

test("subpath exports map to their source file", () => {
  assert.equal(sourceOfExport({ types: "./dist/testkit.d.ts", import: "./dist/testkit.js" }), "src/testkit.ts");
  assert.equal(sourceOfExport("./dist/index.js"), "src/index.ts");
});

test("a page has the install command, the README, the exports, the version token and the changelog, in each language", () => {
  for (const locale of ["en", "fr"]) {
    const page = renderPage(pkg, locale, messages());
    assert.match(page, /^---\ntitle: "@krizaka\/demo"\ndescription: "One line\."\n---/);
    assert.ok(page.includes(installTabs("@krizaka/demo")));
    assert.match(page, /Hello \\\{world\\\} &lt;b>/);
    assert.match(page, /\| `makeIt` \| function \| Makes \\\| it\. \|/);
    assert.match(page, /%@krizaka\/demo%/);
    assert.match(page, /## Changelog/);
    assert.equal(page.includes("> Note"), locale === "fr");
  }
});

test("an unpublished package states no version", () => {
  const page = renderPage({ ...pkg, version: null }, "en", messages());
  assert.doesNotMatch(page, /%@krizaka\/demo%/);
  assert.match(page, /Not on npm/);
});

test("a package without its one-line message fails the page", () => {
  assert.throws(() => renderPage(pkg, "en", { ...messages(), packages: {} }), /packages\.demo\.hook/);
});

test("the repository README is the catalogue: it gives the order, and a missing package fails", () => {
  const readme = "| [`a`](packages/a#readme) |\n| [`b`](packages/b#readme) |";
  assert.deepEqual(orderFromReadme(readme, ["b", "a"]), ["a", "b"]);
  assert.throws(() => orderFromReadme(readme, ["a", "b", "c"]), /does not list c/);
});

test("a plain-JavaScript package (no build, subpath exports only) has a page: its files are read as they are, a non-module exports nothing", () => {
  assert.equal(sourceOfExport("./eslint/index.js"), "./eslint/index.js");
  assert.equal(sourceOfExport("./dist/index.js"), "src/index.ts");
  const dir = mkdtempSync(join(tmpdir(), "kz-js-"));
  writeFileSync(join(dir, "stack.js"), "/** The stack rules. */\nexport function krizakaStack() { return []; }\n");
  assert.deepEqual(
    exportsOf(join(dir, "stack.js")).map((e) => [e.name, e.kind]),
    [["krizakaStack", "function"]],
  );
  assert.deepEqual(exportsOf(join(dir, "missing.json")), []);
  assert.deepEqual(exportsOf(null), []);
});

test("a version range with `<` (a peer such as `>=0.49.13 <0.50`) is code on the page, never MDX markup", () => {
  const page = renderPage(
    { ...pkg, peerDependencies: { opendal: ">=0.49.13 <0.50" }, dependencies: { a: "<2" } },
    "en",
    messages(),
  );
  assert.match(page, /`opendal` `>=0\.49\.13 <0\.50`/);
  assert.match(page, /`a` `<2`/);
});

test("a product's client is not a public package", () => {
  assert.deepEqual(publicPackages(["auth", "sovkora-client", "org"]), ["auth", "org"]);
});

test("a page without a public package is deleted", () => {
  const dir = mkdtempSync(join(tmpdir(), "kz-pages-"));
  const kept = ["auth.fr.mdx", "auth.mdx", "meta.json", "start.fr.mdx", "start.mdx"];
  for (const file of [...kept, "sovkora-client.mdx", "sovkora-client.fr.mdx"]) writeFileSync(join(dir, file), "x");
  deleteStalePages(dir, ["auth"]);
  assert.deepEqual(readdirSync(dir).sort(), kept);
});

const history = [
  "# @krizaka/demo",
  "",
  "## 1.1.0",
  "",
  "### Minor Changes",
  "",
  "- abc1234: Reads through Sovkora's door.",
  "",
  "  More about the door.",
  "",
  "## 1.0.0",
  "",
  "### Patch Changes",
  "",
  "- [#7](https://x.y/7) Thanks [@someone](https://github.com/someone)! - Initial release.",
  "- def5678: Updated dependencies",
  "  - `verikora` is a brand id.",
  "",
].join("\n");

test("an entry about one product is left out and its version stays", () => {
  const out = changelogBody(history, "demo");
  assert.match(out, /^### 1\.1\.0$/m);
  assert.doesNotMatch(out, /Sovkora|verikora|More about the door|Minor changes/);
  assert.match(out, /^### 1\.0\.0$/m);
  assert.match(out, /^- \[#7\]\(https:\/\/x\.y\/7\) Initial release\.$/m);
});

test("the organisation's changelog keeps the products' names", () => {
  assert.match(changelogBody(history, "org"), /Sovkora's door/);
});

test("a shortened changelog links to the full file", () => {
  const link = "[Full changelog](https://github.com/krizaka/krizaka-ts/blob/main/packages/demo/CHANGELOG.md)";
  assert.ok(changelogBody(history, "demo", "Full changelog").endsWith(`\n\n${link}`));
  assert.doesNotMatch(changelogBody(pkg.changelog, "demo", "Full changelog"), /Full changelog/);
});

test("a changelog loses the name written before a date and keeps the date", () => {
  const out = changelogBody("## 1.0.0\n\n- abc1234: One address (Someone, 2026-10-27).\n", "demo");
  assert.match(out, /^- One address \(2026-10-27\)\.$/m);
});

/** A changelog of one version: one entry to leave out, one to keep. */
const oneToLeaveOut = (entry) => `## 1.0.0\n\n### Patch Changes\n\n- abc1234: ${entry}\n- def5678: A bird per brand.\n`;

for (const [what, entry] of [
  ["a development account", "Someone owns the shop on dev, in the `someone-shop` workspace; the account role is USER."],
  ["the list of the development accounts", "The cast names every dev account."],
  ["a deployed test account", "The cast is the deployed QA accounts."],
  ["the development accounts in full words", "The cast names the development accounts."],
])
  test(`an entry about ${what} is left out of every package's page, the organisation's too`, () => {
    for (const id of ["demo", "org"]) {
      const out = changelogBody(oneToLeaveOut(entry), id, "Full changelog");
      assert.equal(
        out,
        `### 1.0.0\n\n**Patch changes**\n\n- A bird per brand.\n\n[Full changelog](https://github.com/krizaka/krizaka-ts/blob/main/packages/${id}/CHANGELOG.md)`,
      );
    }
  });

const companyAddress = (name) => [name, "krizaka.com"].join("@");

for (const [what, entry, kept] of [
  ["one company address", `The default is ${companyAddress("someone")}.`, "The default is a company address."],
  [
    "a list of company addresses",
    `The list (default \`${companyAddress("one")}\`, \`${companyAddress("two")}\`) is closed.`,
    "The list (default company addresses) is closed.",
  ],
  ["a person's words", "The form too (founder, 2026-01-31: « use this one »).", "The form too (founder, 2026-01-31)."],
  ["words in curly quotes", "A new rule (Someone, 2026-01-31: “use this one”).", "A new rule (2026-01-31)."],
])
  test(`an entry with ${what} stays, without it`, () => {
    for (const id of ["demo", "org"])
      assert.equal(
        changelogBody(oneToLeaveOut(entry), id, "Full changelog"),
        `### 1.0.0\n\n**Patch changes**\n\n- ${kept}\n- A bird per brand.`,
      );
  });
