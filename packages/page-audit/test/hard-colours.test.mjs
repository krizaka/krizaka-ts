import assert from "node:assert/strict";

import { afterEach, describe, it } from "vitest";

import { hardColorsOf } from "../src/page-audit.mjs";

/** The probe runs in the page: give it a `document` that holds these inline styles. */
const countIn = (...styles) => {
  globalThis.document = { querySelectorAll: () => styles.map((s) => ({ getAttribute: () => s })) };
  return hardColorsOf();
};

describe("hard-coded inline colours", () => {
  afterEach(() => {
    delete globalThis.document;
  });

  it("a colour of one theme is hard-coded", () => {
    assert.equal(countIn("color:#ff0000"), 1);
    assert.equal(countIn("color:var(--kz-ink)"), 0);
  });

  it("a colour that holds both themes is not hard-coded", () => {
    assert.equal(countIn("color:light-dark(#111111, #eeeeee)"), 0);
    assert.equal(countIn("background:light-dark(rgb(0 0 0), rgba(255,255,255,.9));width:10px"), 0);
  });

  it("a colour of one theme is hard-coded beside one that holds both", () => {
    assert.equal(countIn("color:light-dark(#111, #eee);background:#ff0000"), 1);
    assert.equal(countIn("background:#ff0000;color:light-dark(#111, #eee)"), 1);
  });
});
