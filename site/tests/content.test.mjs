import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brands } from "@krizaka/org";
import { checkContent, repositoryPackages } from "../scripts/check-content.mjs";
import { namesProduct, publicPackages } from "../scripts/packages-lib.mjs";

const SITE = new URL("..", import.meta.url).pathname;
const DOCS = join(SITE, "content", "docs");
const read = (...path) => readFileSync(join(...path), "utf8");
const listed = () => publicPackages(repositoryPackages());
const pages = () => readdirSync(DOCS).filter((file) => file.endsWith(".mdx"));
/** The organisation's package is the exception: the products' public names are its data. */
const generic = () => listed().filter((id) => id !== "org");

/* The two forms a person was named in, written so that this public test holds no name. */
const PERSON = [/Thanks \[@/, /\b\p{Lu}\p{Ll}+, \d{4}-\d{2}-\d{2}\)/u, /\b\p{Lu}\p{Ll}+['’]s call\b/u];
/* What only the company uses: a development account, a person's words after a date, its cockpit, its e-mail addresses. */
const INTERNAL = [
  /\b(dev|development|QA) accounts?\b|\baccounts already deployed on dev\b|\bshop on dev\b/i,
  /\d{4}-\d{2}-\d{2}: [«“]/,
  /\bcockpit\b/i,
  /@krizaka\.com\b/i,
];
const namesPerson = (text) => PERSON.some((form) => form.test(text));

test("every package of the repository has its pages, its meta entry and its one line, in both languages (after `npm run gen`)", () => {
  assert.ok(repositoryPackages().length >= 6);
  assert.deepEqual(checkContent(), []);
});

test("a package without a page fails the check", () => {
  const dir = mkdtempSync(join(tmpdir(), "kz-content-"));
  mkdirSync(dir, { recursive: true });
  for (const f of ["start.mdx", "start.fr.mdx"])
    writeFileSync(join(dir, f), "---\ntitle: T\ndescription: D\n---\n\ntext\n");
  for (const f of ["meta.json", "meta.fr.json"]) writeFileSync(join(dir, f), JSON.stringify({ pages: ["start"] }));
  const errors = checkContent({ dir, ids: ["ghost"], messages: join(SITE, "messages") });
  assert.ok(errors.some((e) => /ghost\.mdx: missing/.test(e)));
  assert.ok(errors.some((e) => /does not list ghost/.test(e)));
  assert.ok(errors.some((e) => /packages\.ghost\.hook/.test(e)));
});

test("every public package has its pages and no other package has one", () => {
  const expected = ["start", ...listed()].flatMap((id) => [`${id}.mdx`, `${id}.fr.mdx`]);
  assert.deepEqual(pages().sort(), expected.sort());
});

test("no package README names a product", () => {
  const named = generic().filter((id) => namesProduct(read(SITE, "..", "packages", id, "README.md")));
  assert.deepEqual(named, []);
});

test("no export summary names a product", () => {
  const { packages } = JSON.parse(read(SITE, "lib", "generated", "packages.json"));
  const named = packages
    .filter((p) => generic().includes(p.id))
    .flatMap((p) => [...p.exports, ...p.subpaths.flatMap((s) => s.exports)].map((e) => ({ ...e, id: p.id })))
    .filter((e) => namesProduct(e.summary))
    .map((e) => `${e.id}: ${e.name}`);
  assert.deepEqual(named, []);
});

test("no package page names a person", () => {
  assert.ok(namesPerson("(Someone, 2026-01-01)") && namesPerson("is Someone's call") && namesPerson("Thanks [@x](y)!"));
  const named = pages().filter((file) => namesPerson(read(DOCS, file)));
  assert.deepEqual(named, []);
});

test("no package page shows a development account, a person's words, an internal tool or an address of the company", () => {
  const shown = pages().flatMap((file) => {
    const text = read(DOCS, file);
    return INTERNAL.filter((form) => form.test(text)).map((form) => `${file}: ${text.match(form)[0]}`);
  });
  assert.deepEqual(shown, []);
});

test("the mail page keeps the upgrade warning of 0.2.0, without an address", () => {
  for (const file of ["mail.mdx", "mail.fr.mdx"]) {
    const entry = read(DOCS, file).split("\n### 0.2.0\n")[1].split("\n### ")[0];
    assert.match(entry, /mail goes only to the test allowlist/);
    assert.match(entry, /migration 2 adds the status: apply it before deploying/);
    assert.match(entry, /must set `environment: "production"`/);
    assert.doesNotMatch(entry, /@krizaka/);
  }
});

test("llms.txt links each product by its name and describes none", () => {
  const post = read(SITE, "scripts", "postbuild.mjs");
  const described = brands.filter((b) => post.includes(`- [${b.commercialName}](${b.domains.dev}):`));
  const siteDescribed = brands.filter((b) => post.includes(`- [${b.commercialName}](${b.domains.site}):`));
  assert.deepEqual([...described, ...siteDescribed], []);
});

test("no message the pages carry names a product", () => {
  // the whole dictionary is embedded in every page, so a message no page shows is published all the same
  assert.deepEqual(
    ["en", "fr"].filter((locale) => namesProduct(read(SITE, "messages", `${locale}.json`))),
    [],
  );
});
