import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { brands } from "@krizaka/org";
import { repositoryPackages } from "../../scripts/check-content.mjs";
import { publicPackages } from "../../scripts/public-packages.mjs";
import { addressOf, builtPages, LOCALES, packages, withSite, words } from "./built-site.mjs";

/* The home as a visitor reads it (krizaka-internal#8137), against the messages, the guide and what npm listed at the build. */

/** The text of an element as it is read: one space between words. */
const read = async (element) => (await element.textContent()).replaceAll(/\s+/g, " ").trim();
const spaced = (text) => text.replaceAll(/\s+/g, " ");

test("the first screen holds the title, the lead, the state and the button", () =>
  withSite(async (open) => {
    const published = packages().filter((one) => one.version).length;
    for (const locale of LOCALES) {
      const { hero } = words(locale).home;
      for (const [width, height] of [
        [360, 780],
        [1440, 900],
      ]) {
        const page = await open({ path: addressOf(locale), width, height });
        const title = page.getByRole("heading", { level: 1 });
        assert.equal(await read(title), spaced(`${hero.promise} ${hero.result}`));
        const shown = {
          title,
          lead: page.getByText(hero.lead, { exact: true }),
          state: page.locator("[data-state-of-the-library]").first(),
          button: page.getByRole("link", { name: hero.action }).first(),
        };
        assert.equal(await read(shown.state), spaced(`${hero.stage} ${hero.release.replace("{count}", published)}`));
        assert.equal(await shown.button.getAttribute("href"), addressOf(locale, "start"));
        for (const [name, element] of Object.entries(shown)) {
          const box = await element.boundingBox();
          const inside = box.y >= 0 && box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width;
          assert.ok(inside, `${locale} ${width}×${height}: the ${name} is at ${JSON.stringify(box)}`);
        }
      }
    }
  }));

const INSTALL_LINES = {
  npm: "npm install @krizaka/db",
  pnpm: "pnpm add @krizaka/db",
  yarn: "yarn add @krizaka/db",
  bun: "bun add @krizaka/db",
};

test("each package manager has its install line", () =>
  withSite(async (open) => {
    const shown = packages().find((one) => one.name === "@krizaka/db");
    for (const locale of LOCALES) {
      const page = await open({ path: addressOf(locale) });
      const install = page.locator("[data-block=install]");
      assert.deepEqual(await install.getByRole("tab").allTextContents(), Object.keys(INSTALL_LINES));
      for (const [manager, line] of Object.entries(INSTALL_LINES)) {
        await install.getByRole("tab", { name: manager, exact: true }).click();
        assert.equal(await read(install.locator("pre:visible")), line, `${locale} ${manager}`);
      }
      const facts = await install
        .locator("dl > div")
        .evaluateAll((pairs) => pairs.map((pair) => [...pair.children].map((one) => one.textContent)));
      const { version, node, license } = words(locale).docs.facts;
      assert.deepEqual(facts[0], [`${version} (@krizaka/db)`, shown.version]);
      assert.equal(facts[1][0], node);
      assert.ok(facts[1][1].startsWith(shown.node.replace(">=", "")), facts[1][1]);
      assert.deepEqual(facts[2], [license, shown.license]);
    }
  }));

const drawnRows = (drawing, row) =>
  drawing.locator(row).evaluateAll((all) =>
    all.map((one) => {
      const name = one.querySelector("a");
      return { name: name.textContent, page: new URL(name.href).pathname, text: one.textContent };
    }),
  );

test("every public package has its row", () =>
  withSite(async (open) => {
    const listed = packages();
    const expected = publicPackages(repositoryPackages()).map((id) => `@krizaka/${id}`);
    for (const locale of LOCALES) {
      const { home, docs } = words(locale);
      for (const [width, shown, row] of [
        [1440, "table", "tbody tr"],
        [390, "phone", ":scope > div"],
      ]) {
        const page = await open({ path: addressOf(locale), width });
        const title = home.packages.title.replace("{count}", expected.length);
        await page.getByRole("heading", { level: 2, name: title, exact: true }).waitFor();
        const drawings = page.locator("[data-rows]:visible");
        const drawn = await drawings.evaluateAll((all) => all.map((one) => one.dataset.rows));
        assert.deepEqual(drawn, [shown], `${width}: the rows are read once`);
        const rows = await drawnRows(drawings, row);
        assert.deepEqual(rows.map(({ name }) => name).toSorted(), expected.toSorted());
        for (const { name, page: address, text } of rows) {
          const { id, version } = listed.find((one) => one.name === name);
          assert.equal(address, addressOf(locale, id), name);
          assert.ok(existsSync(new URL(`../../out${address}index.html`, import.meta.url)), `${address} is not built`);
          assert.ok(text.endsWith(version ?? docs.facts.unpublished), `${name}: ${text}`);
        }
      }
    }
  }));

/** The words alone: the page sets the guide's Markdown and punctuation its own way, and changes no word. */
const wordsOf = (text) => text.replaceAll(/[^\p{L}\p{N}]+/gu, " ").trim();
const GUIDES = { en: "start.mdx", fr: "start.fr.mdx" };

test("what a package asks is read from the guide", () =>
  withSite(async (open) => {
    for (const locale of LOCALES) {
      const guide = readFileSync(new URL(`../../content/docs/${GUIDES[locale]}`, import.meta.url), "utf8");
      const asked = guide.split("\n").filter((line) => line.startsWith("- **"));
      assert.equal(asked.length, 5);
      const page = await open({ path: addressOf(locale) });
      const section = page.locator("section[aria-labelledby=asks]");
      assert.deepEqual((await section.getByRole("listitem").allTextContents()).map(wordsOf), asked.map(wordsOf));
      const title = wordsOf(await read(section.getByRole("heading", { level: 2 })));
      assert.ok(
        guide.split("\n").some((line) => line.startsWith("## ") && wordsOf(line) === title),
        title,
      );
    }
  }));

const PRODUCTS = brands.filter((brand) => brand.kind === "product").map((brand) => brand.commercialName);

/** What a page says apart from the family strip, in its text and its attributes: read by the browser's own parser, without scripts. */
const saidOutsideTheStrip = (page, html) =>
  page.evaluate((source) => {
    const parsed = new DOMParser().parseFromString(source, "text/html");
    for (const left of parsed.querySelectorAll("script, [data-family-strip]")) left.remove();
    return parsed.documentElement.outerHTML.toLowerCase();
  }, html);

test("no product is named outside the family strip", () =>
  withSite(async (open) => {
    assert.ok(PRODUCTS.includes("Sovkora") && PRODUCTS.includes("Verikora"));
    const page = await open({});
    const sample = await saidOutsideTheStrip(page, '<p title="Kridoc">a</p><nav data-family-strip="">Sovkora</nav>');
    assert.ok(sample.includes("kridoc") && !sample.includes("sovkora"));
    // The products' public names are the data of @krizaka/org: its page says them.
    for (const [file, html] of builtPages().filter(([name]) => !/^(?:fr\/)?org\//.test(name))) {
      const said = await saidOutsideTheStrip(page, html);
      assert.deepEqual(
        PRODUCTS.filter((name) => said.includes(name.toLowerCase())),
        [],
        file,
      );
    }
  }));
