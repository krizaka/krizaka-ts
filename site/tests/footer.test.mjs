import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";

/* One footer (SiteFoot): the library's SiteFooter, whose legal line, legal links and social accounts are @krizaka/org's. The built
   pages are read by built/register.test.mjs; this keeps a second footer, or a typed address, out of the sources. */
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const walk = (dir) =>
  readdirSync(new URL(`../${dir}/`, import.meta.url)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(new URL(`../${rel}`, import.meta.url)).isDirectory() ? walk(rel) : [rel];
  });

test("the frame renders the footer once, after the page", () => {
  const frame = read("app/components/SiteRoot.tsx");
  assert.equal(frame.match(/<SiteFoot\b/g)?.length, 1);
  const content = frame.indexOf("<main id={CONTENT}>{children}</main>");
  assert.ok(content > 0 && content < frame.indexOf("<SiteFoot"));
  assert.doesNotMatch(frame, /<DocsLayout/, "the sidebar belongs to the documentation, not to the home");
});

test("the legal line and the social accounts are the ones of @krizaka/org", () => {
  const footer = read("app/components/SiteFoot.tsx");
  for (const source of [
    "org.company.legalName",
    "org.company.city",
    "org.footer.legal",
    "org.links.social",
  ])
    assert.ok(footer.includes(source), source);
  assert.ok(!footer.includes("neq"), "the company's number stays on krizaka.com");
});

test("no second footer and no typed social account", () => {
  const sources = walk("app").filter((f) => /\.tsx?$/.test(f));
  const footers = sources.filter((f) =>
    /<FamilyFooter\b|<SiteFooter\b|<footer\b|@krizaka\/ui\/site-footer/.test(read(f)),
  );
  assert.deepEqual(footers, ["app/components/SiteFoot.tsx"]);
  const typed = /linkedin\.com|instagram\.com|facebook\.com|youtube\.com/;
  assert.deepEqual(
    sources.filter((f) => typed.test(read(f))),
    [],
  );
});
