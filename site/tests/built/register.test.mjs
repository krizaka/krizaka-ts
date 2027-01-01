import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { addressOf, builtPages, LOCALES, lostIn, THEMES, withSite, words } from "./built-site.mjs";

/* The product register on the built site (krizaka-internal#8137): every page wears the bar, the footer, the faces and the theme of the
   validated boards, drawn by @krizaka/ui, and nothing of the former paper look is left. */

test("every page wears the product register", () =>
  withSite(async (open) => {
    const pages = builtPages();
    assert.ok(pages.length >= 60, `${pages.length} pages`);
    for (const [file, html] of pages) {
      const [root] = /<html[^>]*>/.exec(html);
      assert.match(root, /data-surface="product"/, file);
      assert.doesNotMatch(
        root,
        /class="[^"]*\b(?:dark|brand-)/,
        `${file}: the theme is the visitor's, the brand Krizaka's`,
      );
      const frames = file.startsWith("404") || file.startsWith("_not-found") ? LOCALES.length : 1;
      assert.equal(html.split('data-floating="true"').length - 1, frames, `${file}: the library's floating bar`);
      assert.equal(html.split("<footer").length - 1, frames, `${file}: one footer`);
      assert.match(
        html,
        /Technologies Krizaka Inc\. · Montréal/,
        `${file}: the library's legal line, without the company's number`,
      );
      assert.doesNotMatch(html, /data-bird="|data-paper="|kz-paper|Fig\.\s*\d/, `${file}: no bird, no ruled paper`);
    }
    for (const path of ["/", "/fr/start/", lostIn("en")]) {
      const page = await open({ path });
      assert.equal(
        await page.evaluate(() => getComputedStyle(document.body).backgroundImage),
        "none",
        `${path}: a plain ground`,
      );
    }
  }));

/** The theme a page shows: its switch, its ground, and the colour it gives the browser's own bar. */
const shownTheme = (page) =>
  page.evaluate(() => ({
    light: document.documentElement.classList.contains("light"),
    ground: getComputedStyle(document.body).backgroundColor,
    around: [...document.querySelectorAll('meta[name="theme-color"]')]
      .filter((meta) => matchMedia(meta.media).matches)
      .map((meta) => {
        const probe = document.createElement("i");
        probe.style.color = meta.content;
        return document.body.appendChild(probe) && getComputedStyle(probe).color;
      }),
  }));

test("the theme follows the system", () =>
  withSite(async (open) => {
    for (const colorScheme of THEMES) {
      for (const path of ["/", "/fr/start/", lostIn("fr")]) {
        const { light, ground, around } = await shownTheme(await open({ path, colorScheme }));
        assert.equal(light, colorScheme === "light", `${path} in a ${colorScheme} system`);
        assert.deepEqual(around, [ground], `${path}: one theme-color, the page's own ground in ${colorScheme}`);
      }
      const chosen = colorScheme === "light" ? "dark" : "light";
      assert.equal(
        (await shownTheme(await open({ theme: chosen, colorScheme }))).light,
        chosen === "light",
        "a saved choice wins",
      );
    }
    const page = await open({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(() => !document.documentElement.classList.contains("light"));
  }));

/** The faces the browser really drew an element with, not the ones the styles ask for. */
async function facesOf(page, selector) {
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
  return [...new Set(fonts.map((font) => font.familyName))];
}

test("the two faces are the ones of the register", () =>
  withSite(async (open) => {
    for (const [path, titles, texts] of [
      ["/fr/", ["h1", "main h2:not(.sr-only)", "header a"], ["main p", "main li span", "footer li a"]],
      ["/start/", ["header a"], ["article p", "footer li a"]],
      [lostIn("en"), ["h1", "header a"], ["main h1 + p", "footer li a"]],
    ]) {
      const page = await open({ path });
      for (const title of titles)
        assert.deepEqual(await facesOf(page, title), ["Plus Jakarta Sans"], `${path} ${title}`);
      for (const text of texts)
        assert.deepEqual(await facesOf(page, text), ["Atkinson Hyperlegible Next"], `${path} ${text}`);
    }
    // The code is in the system's own monospace: no web face is loaded for it.
    const code = await (
      await open({})
    ).evaluate(() => getComputedStyle(document.querySelector("pre code, pre")).fontFamily);
    assert.match(code, /monospace/);
    assert.doesNotMatch(code, /courier|atkinson/i);
  }));

const MARKED = ["Krizaka", "Sovkora", "Verikora", "Folioviv", "Kridoc", "Krizaka Agents"];
const SITES = { en: "Blog", fr: "Blogue" };

test("the family strip holds six marks and five sites", () =>
  withSite(async (open) => {
    for (const locale of LOCALES) {
      const page = await open({ path: addressOf(locale) });
      const rows = await page.locator("footer [data-family-strip] ul").evaluateAll((lists) =>
        lists.map((list) =>
          [...list.children].map((item) => ({
            name: item.textContent,
            marks: item.querySelectorAll("svg").length,
            here: item.querySelector("[aria-current=page]") !== null,
            href: item.querySelector("a")?.href,
          })),
        ),
      );
      const [marked, sites] = rows;
      assert.equal(rows.length, 2);
      assert.deepEqual(
        marked.map(({ name, marks }) => [name, marks]),
        MARKED.map((name) => [name, 1]),
        `${locale}: the six marks`,
      );
      assert.deepEqual(
        sites.map(({ name, marks }) => [name, marks]),
        [SITES[locale], "Krizaka UI", "Krizaka Java", "Krizaka TypeScript", "Krizaka Rust"].map((name) => [name, 0]),
        `${locale}: the five sites`,
      );
      assert.deepEqual(
        sites.filter((site) => site.here).map((site) => site.name),
        ["Krizaka TypeScript"],
      );
      for (const { name, here, href } of [...marked, ...sites])
        if (!here) assert.match(href, /^https:\/\/(?!github|dev\.)/, name);
    }
  }));

const targetsOf = (page) =>
  page.locator(":is(.kz-site-bar, footer) :is(a, button):visible").evaluateAll((list) =>
    list.map((one) => {
      const { width, height } = one.getBoundingClientRect();
      return { name: one.getAttribute("aria-label") ?? one.textContent, width, height };
    }),
  );

test("the targets of the frame are large enough", () =>
  withSite(async (open) => {
    for (const path of [addressOf("en"), addressOf("fr"), addressOf("fr", "start"), lostIn("fr")]) {
      for (const width of [360, 1440]) {
        const page = await open({ path, width });
        const locale = path.startsWith("/fr/") ? "fr" : "en";
        if (width === 360) await page.locator(`button[aria-label="${words(locale).bar.open}"]:visible`).click();
        const targets = await targetsOf(page);
        // The bar (brand, two sections, search, source, theme, language) and the footer (ten of the family, three of this site, the
        // signature, the legal links, the social accounts).
        assert.ok(targets.length >= 26, `${path} ${width}: ${targets.length} targets`);
        const small = targets.filter(({ width: across, height }) => height < 44 || across < 24);
        assert.deepEqual(small, [], `${path} at ${width}px`);
      }
    }
  }));

test("the footer states no version: each package has its own", () => {
  for (const [file, html] of builtPages()) {
    const footer = html
      .slice(html.indexOf("<footer"), html.lastIndexOf("</footer>"))
      .replaceAll(/<svg[\s\S]*?<\/svg>/g, "");
    assert.doesNotMatch(footer.replaceAll(/<[^>]+>/g, " "), /\bv?\d+\.\d+\.\d+/, file);
  }
});

/** The page's own content: past the bar, and past the sidebar in the documentation. */
const CONTENTS = { "": "main", start: "main article", "api-keys": "main article" };

test("the one skip link leads to the content, in the language of the page", () =>
  withSite(async (open) => {
    const pages = LOCALES.flatMap((locale) => [
      ...Object.entries(CONTENTS).map(([slug, content]) => ({ locale, path: addressOf(locale, slug), content })),
      { locale, path: lostIn(locale), content: "main" },
    ]);
    for (const { locale, path, content } of pages) {
      const page = await open({ path });
      const { skip } = words(locale).bar;
      assert.deepEqual(
        await page
          .getByRole("link", { name: /^(?:skip to|aller au)/i })
          .evaluateAll((links) => links.map((link) => link.innerText.trim())),
        [skip],
        `${path}: one skip link`,
      );
      await page.keyboard.press("Tab");
      const first = await page.evaluate(() => ({
        says: document.activeElement.innerText.trim(),
        height: document.activeElement.getBoundingClientRect().height,
      }));
      assert.equal(first.says, skip, `${path}: the first stop of the keyboard`);
      assert.ok(first.height > 20, `${path}: it is drawn when it has the focus`);
      await page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
      const next = await page.evaluate(
        (selector) => ({
          inside: document.activeElement.closest(selector) !== null,
          html: document.activeElement.outerHTML.slice(0, 160),
        }),
        content,
      );
      assert.ok(next.inside, `${path}: the next stop is in the content, not ${next.html}`);
    }
  }));

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

test("the pages pass axe in both themes", () =>
  withSite(async (open) => {
    const found = [];
    for (const colorScheme of THEMES) {
      for (const width of [390, 1440]) {
        for (const path of LOCALES.flatMap((locale) => [addressOf(locale), lostIn(locale)])) {
          const page = await open({ path, colorScheme, width });
          await page.addScriptTag({ path: AXE });
          const { violations } = await page.evaluate(() => globalThis.axe.run());
          found.push(
            ...violations.map(
              ({ id, nodes }) =>
                `${path} ${colorScheme} ${width}: ${id}: ${nodes.map((node) => node.target).join(", ")}`,
            ),
          );
          await page.context().close();
        }
      }
    }
    assert.deepEqual(found, []);
  }));
