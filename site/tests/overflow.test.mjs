import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAGES, THEMES, WIDTHS } from "../scripts/check-overflow.mjs";

const workflow = () => readFileSync(new URL("../../.github/workflows/site.yml", import.meta.url), "utf8");

/* The overflow check runs in CI against the built site (.github/workflows/site.yml). This guards the check itself: it must
   keep covering the narrowest phone to a wide desktop, the home in both languages and both themes, and CI must keep running it. */
test("the check covers 320 to 1440 px and both languages", () => {
  assert.deepEqual([Math.min(...WIDTHS), Math.max(...WIDTHS)], [320, 1440]);
  for (const width of [360, 390, 768, 1024]) assert.ok(WIDTHS.includes(width), `${width}px`);
  assert.deepEqual([...THEMES].sort(), ["dark", "light"]);
  for (const path of ["/", "/fr/", "/start/", "/fr/start/"]) assert.ok(PAGES.includes(path), path);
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
