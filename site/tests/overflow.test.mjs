import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pagesOf, THEMES, WIDTHS } from "../scripts/check-overflow.mjs";

const workflow = () => readFileSync(new URL("../../.github/workflows/site.yml", import.meta.url), "utf8");

/* The overflow check runs in CI against the built site (.github/workflows/site.yml). This guards the check itself: it must
   keep covering the narrowest phone to a wide desktop, every built page in both languages and both themes, and CI must keep running it. */
/** A built site with these files, for one test. */
function siteOf(t, files) {
  const out = mkdtempSync(join(tmpdir(), "overflow-"));
  t.after(() => rmSync(out, { recursive: true }));
  for (const file of files) {
    mkdirSync(dirname(join(out, file)), { recursive: true });
    writeFileSync(join(out, file), "");
  }
  return out;
}

test("the check covers 320 to 1440 px and both languages", (t) => {
  assert.deepEqual([Math.min(...WIDTHS), Math.max(...WIDTHS)], [320, 1440]);
  for (const width of [360, 390, 768, 1024]) assert.ok(WIDTHS.includes(width), `${width}px`);
  assert.deepEqual([...THEMES].sort(), ["dark", "light"]);
  const out = siteOf(t, ["index.html", "fr/index.html", "org/index.html", "fr/org/index.html", "404.html", "llms.txt"]);
  assert.deepEqual(pagesOf(out), ["/", "/404.html", "/fr/", "/fr/org/", "/org/"], "every built page");
});

test("the check fails when nothing is built", (t) => {
  assert.throws(() => pagesOf(siteOf(t, ["404.html"])), /run `npm run build` first/);
});

test("CI builds the site, then runs the overflow check on it", () => {
  const ci = workflow();
  assert.ok(ci.indexOf("npm run build") < ci.indexOf("scripts/check-overflow.mjs"));
  for (const p of ["start", "auth", "settings", "api-keys", "webhooks", "organize", "brief"])
    assert.ok(
      ci.includes(`${p}/index.html`) && ci.includes(`fr/${p}/index.html`),
      `site.yml expects the ${p} page in both languages`,
    );
});

test("CI installs a browser, then runs the tests of the built site after the build", () => {
  const steps = ["npm test\n", "npm run build\n", "playwright install", "npm run test:built\n"];
  const places = steps.map((step) => workflow().indexOf(step));
  assert.ok(places[0] > 0);
  assert.deepEqual(
    places,
    places.toSorted((a, b) => a - b),
  );
});
