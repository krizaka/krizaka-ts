import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { org } from "@krizaka/org";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("the bar links this site and its source only: the family is in the footer", () => {
  const bar = read("app/components/SiteBar.tsx");
  assert.doesNotMatch(bar, /NavBar\.Family|KRIZAKA_URL|https?:\/\//);
  for (const part of ["Brand", "Repo", "Language", "Mobile", "MobilePreferences"])
    assert.match(bar, new RegExp(String.raw`<NavBar\.${part}\b`), part);
  assert.match(read("app/components/SiteFoot.tsx"), /current="ts"/);
});

test("the footer is the one every site shares: this site draws no family of its own", () => {
  const foot = read("app/components/SiteFoot.tsx");
  assert.match(foot, /siteFooterConfig\(org, \{/);
  assert.doesNotMatch(foot, /https?:\/\/|className|social|legal:/);
  assert.doesNotMatch(read("app/globals.css"), /kz-site-foot/);
  assert.equal(existsSync(new URL("../app/components/FamilyStrip.tsx", import.meta.url)), false);
  assert.equal(org.family.find((member) => member.id === "ts").url, "https://ts.krizaka.com");
});
