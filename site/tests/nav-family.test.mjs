import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { family } from "@krizaka/org";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("the bar links this site and its source only: the family is in the footer", () => {
  const bar = read("app/components/SiteBar.tsx");
  assert.doesNotMatch(bar, /NavBar\.Family|KRIZAKA_URL|https?:\/\//);
  for (const part of ["Brand", "Repo", "Language", "Mobile", "MobilePreferences"])
    assert.match(bar, new RegExp(String.raw`<NavBar\.${part}\b`), part);
  assert.match(read("app/components/SiteFoot.tsx"), /current="ts"/);
});

test("the strip reads the family table of @krizaka/org: no typed member, no typed address", () => {
  const strip = read("app/components/FamilyStrip.tsx");
  assert.match(strip, /import \{ family \} from "@krizaka\/org"/);
  assert.doesNotMatch(strip, /https?:\/\//);
  const marked = new Set(["krizaka", "sovkora", "verikora", "folioviv", "kridoc", "agents"]);
  const shown = family.filter((member) => marked.has(member.id) || ["blog", "library"].includes(member.kind));
  assert.equal(shown.length, 11);
  for (const { id, urls } of shown) assert.match(urls.site ?? "", /^https:\/\//, id);
  assert.equal(family.find((member) => member.id === "ts").urls.site, "https://ts.krizaka.com");
});
