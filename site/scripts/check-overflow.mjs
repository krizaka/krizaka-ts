#!/usr/bin/env node
/* No horizontal overflow, measured in a real browser (Playwright) on the built site, at every width people read it at
   (phone 320 to desktop 1440), in both languages and both themes. A page overflows when the document is wider than the
   window, or when a visible element sticks out of it without sitting in a scroller made for that (a code block, a table).
   Every built page is read: a guide is written by its package's README, so any of them can bring a word wider than a phone. A page
   is loaded once, then goes through the themes and the widths.

   Usage: node scripts/check-overflow.mjs --base http://localhost:3000 [--out <dir>] [--playwright <path>] [--shots <dir>]
   With --shots, a screenshot of the home is saved per width and theme (390 and 1440 are the ones a pull request shows). */

import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The widths the site is read at, from the narrowest phone to a wide desktop. */
export const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1440];
export const THEMES = ["dark", "light"];

/** The documentation layout slides to its new columns when the window changes: a page is measured where it ends, not on the way. */
const STILL = "*, ::before, ::after { transition: none !important; animation: none !important; }";

/** The address of every page built in a folder. */
export function pagesOf(out) {
  const files = readdirSync(out, { recursive: true }).filter((file) => file.endsWith(".html"));
  if (!files.includes("index.html")) throw new Error(`check-overflow: no home in ${out}: run \`npm run build\` first`);
  return files.map((file) => `/${file.replace(/index\.html$/, "")}`).sort();
}

/** Runs in the page: the elements that stick out of the window's width, outside any horizontal scroller. */
function measure() {
  const width = document.documentElement.clientWidth;
  const out = [];
  if (document.documentElement.scrollWidth > width + 1)
    out.push(`the document is ${document.documentElement.scrollWidth}px wide in a ${width}px window`);
  const scrolls = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true;
    }
    return false;
  };
  for (const el of document.body.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || (r.right <= width + 1 && r.left >= -1)) continue;
    const style = getComputedStyle(el);
    if (
      style.visibility === "hidden" ||
      style.display === "none" ||
      style.position === "fixed" ||
      style.clipPath !== "none"
    )
      continue;
    if (scrolls(el)) continue;
    out.push(
      `<${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : ""}> spans ${Math.round(r.left)}→${Math.round(r.right)} in a ${width}px window`,
    );
    if (out.length > 6) break;
  }
  return out;
}

const flagOf = (args, name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);

/** Runs in the page: resolves once the browser has laid it out at its new size, and the components that measure it have answered. */
const settled = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 20))));

/** One page in every theme and at every width: the overflows the browser measures, and a screenshot of the homes when asked. */
async function checkPage(page, { base, path, shots }) {
  await page.goto(`${base}${path}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: STILL });
  const problems = [];
  for (const theme of THEMES) {
    await page.emulateMedia({ colorScheme: theme });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(settled);
      problems.push(...(await page.evaluate(measure)).map((issue) => `${path} @${width} ${theme}: ${issue}`));
      if (shots && (path === "/" || path === "/fr/") && (width === 390 || width === 1440))
        await page.screenshot({
          path: join(shots, `home${path === "/" ? "" : "-fr"}-${width}-${theme}.png`),
          fullPage: true,
        });
    }
  }
  return problems;
}

async function main() {
  const args = process.argv.slice(2);
  const base = flagOf(args, "--base", "http://localhost:3000").replace(/\/$/, "");
  const paths = pagesOf(flagOf(args, "--out", fileURLToPath(new URL("../out", import.meta.url))));
  const shots = flagOf(args, "--shots", null);
  const { chromium } = createRequire(import.meta.url)(flagOf(args, "--playwright", "playwright"));
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const problems = [];
  for (const path of paths) problems.push(...(await checkPage(page, { base, path, shots })));
  await browser.close();
  if (problems.length) {
    console.error(problems.map((p) => `check-overflow: ${p}`).join("\n"));
    process.exit(1);
  }
  console.log(
    `check-overflow: ${paths.length} pages × ${WIDTHS.length} widths × ${THEMES.length} themes, no horizontal overflow`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
