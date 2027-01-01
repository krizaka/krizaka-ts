import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { org } from "@krizaka/org";
import { siteFooterConfig } from "@krizaka/ui/site-footer/config";
import { familyLabels } from "@krizaka/ui/sites";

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

test("the footer names the family, the company and its legal pages, in both languages, and no company number", () => {
  for (const locale of ["fr", "en"]) {
    const { family, legal, social } = siteFooterConfig(org, { labels: familyLabels[locale] });
    assert.ok(
      family.members.some((member) => member.id === "ts"),
      locale,
    );
    assert.ok(
      family.members.every((member) => member.id !== "lab"),
      locale,
    );
    assert.equal(legal.legalName, org.company.legalName);
    assert.deepEqual(
      legal.links.map((link) => link.href),
      org.footer.legal.map((link) => link.url[locale]),
    );
    assert.deepEqual(
      social.map((account) => account.href),
      org.links.social.map((account) => account.url),
    );
    assert.doesNotMatch(JSON.stringify({ family, legal, social }), /neq|\b\d{10}\b/i);
  }
  assert.doesNotMatch(read("app/components/SiteFoot.tsx"), /neq/i);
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
