import { test } from "node:test";
import assert from "node:assert/strict";
import { addressOf, withSite, words } from "./built-site.mjs";

/* The dialog of the bar over the full-text index of the site: a word that is in the body of the guide, not in its title. */
const ASKED = [
  { locale: "en", key: "/", word: "hash a password", guide: "/start/" },
  { locale: "fr", key: "Control+k", word: "hacher", guide: "/fr/start/" },
];

test("the dialog finds a word of a guide", () =>
  withSite(async (open) => {
    for (const { locale, key, word, guide } of ASKED) {
      const { search } = words(locale);
      const page = await open({ path: addressOf(locale) });
      await page.getByRole("button", { name: search.label }).waitFor();
      await page.keyboard.press(key);
      const dialog = page.getByRole("dialog", { name: search.label });
      await dialog.getByRole("option").first().waitFor();
      await dialog.getByRole("combobox").fill(word);
      const found = dialog
        .getByRole("option")
        .filter({ hasText: new RegExp(word, "i") })
        .first();
      await found.waitFor();
      const [quoted] = (await found.textContent()).match(new RegExp(word, "i"));
      await found.click();
      await page.waitForURL((url) => url.pathname === guide);
      assert.equal(await page.evaluate(() => document.documentElement.lang), locale);
      assert.ok((await page.locator("article").textContent()).includes(quoted), `${locale}: the guide has the word`);
    }
  }));
