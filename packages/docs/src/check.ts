/**
 * What of a guide no longer matches its product (krizaka-internal#8394). It reads files, so it runs in the product's tests:
 * `expect(await helpProblems(help, "app")).toEqual([])`.
 */
import { access, readdir } from "node:fs/promises";
import path from "node:path";

import {
  type Help,
  HELP_LOCALES,
  type HelpLocale,
  helpRoutes,
  type HelpTask,
  type HelpText,
  type LabelOf,
  labelsIn,
} from "./help";
import { helpHref } from "./link";

const LANGUAGES: Readonly<Record<HelpLocale, string>> = { en: "English", fr: "French" };
const SCREEN_FILE = /^page\.(?:tsx|ts|jsx|js)$/;
const PAGE_FILE = /^([\w-]+)\.ts$/;
const INDEX = "index";
/** A message that is not complete by itself: an ICU argument (`{count}`) or a tag the product fills (`<link>`). */
const PARAMETER = /\{|<\w/;

const inOrder = (a: string, b: string) => a.localeCompare(b);

/** Is the folder part of an address? Not a group `(app)`, a slot `@panel` nor the language. */
const isInAddress = (folder: string) => !(/^\(.*\)$/.test(folder) || folder.startsWith("@") || folder === "[locale]");

/** The addresses the app router answers with a screen, without the language: a folder `_private` answers none. */
async function screensOf(app: string): Promise<Set<string>> {
  const files = await readdir(app, { recursive: true, encoding: "utf8" });
  const folders = files
    .filter((file) => SCREEN_FILE.test(path.basename(file)))
    .map((file) => path.dirname(file).split(path.sep));
  const routed = folders.filter((parts) => !parts.some((part) => part.startsWith("_")));
  return new Set(routed.map((parts) => `/${parts.filter((part) => part !== "." && isInAddress(part)).join("/")}`));
}

const isThere = (file: string): Promise<boolean> =>
  access(file).then(
    () => true,
    () => false,
  );

/** The `help` folder of the web app: beside its app folder, or above it up to the folder of its `package.json`. */
async function helpFolderOf(app: string, folder = path.dirname(path.resolve(app))): Promise<string> {
  if (await isThere(path.join(folder, "help", `${INDEX}.ts`))) return path.join(folder, "help");
  const parent = path.dirname(folder);
  if (parent === folder || (await isThere(path.join(folder, "package.json"))))
    throw new Error(`no help folder with an ${INDEX}.ts beside ${app}, nor above it in its package`);
  return helpFolderOf(app, parent);
}

/** The sentences of a page, each with where it is. */
function sentencesOf({ title, result, steps, notes = [] }: HelpTask): [where: string, text: HelpText][] {
  return [
    ["title", title],
    ["result", result],
    ...steps.map((step, i): [string, HelpText] => [`step ${i + 1}`, step]),
    ...notes.flatMap((note, i): [string, HelpText][] => [
      [`note ${i + 1}, title`, note.title],
      [`note ${i + 1}, text`, note.text],
    ]),
  ];
}

/** What is wrong with a sentence in one language: no word in it, or a label that cannot be shown as it is. */
function gapsOf(sentence: string, locale: HelpLocale, label: LabelOf): string[] {
  if (sentence.trim() === "") return [` has no ${LANGUAGES[locale]} text`];
  return labelsIn(sentence).flatMap((key) => {
    const words = label(locale, key);
    if (!words) return [`: the label ${key} has no ${LANGUAGES[locale]} words in the product`];
    return PARAMETER.test(words) ? [`: the label ${key} takes a parameter (« ${words} »): quote another one`] : [];
  });
}

function pageProblems(page: HelpTask, label: LabelOf, screens: ReadonlySet<string>): string[] {
  const gaps = sentencesOf(page).flatMap(([where, text]) =>
    HELP_LOCALES.flatMap((locale) => gapsOf(text[locale], locale, label).map((gap) => `${where}${gap}`)),
  );
  const gone = page.screens
    .filter((screen) => !screens.has(screen))
    .map((screen) => `the product has no screen ${screen}`);
  return [...gaps, ...gone];
}

/**
 * The screens no page names, although their help entry opens one: `/app/invoices/new` reads as an address of `/app/invoices/[id]`.
 * Only the product knows which page is the right one, so it names the screen.
 */
function borrowedPages(pages: Help["pages"], screens: ReadonlySet<string>): string[] {
  const routes = helpRoutes({ pages });
  return [...screens]
    .filter((screen) => !(screen in routes))
    .sort(inOrder)
    .flatMap((screen) => {
      const page = helpHref("", routes, screen).slice(1);
      return page
        ? [
            `${page}: it opens from the screen ${screen}, which no page names: add that screen to the page it belongs to`,
          ]
        : [];
    });
}

/**
 * One sentence per gap between a guide and its product, empty when there is none: a text missing in one language, a quoted label the
 * product no longer has or that needs a value, a screen that is gone or that opens the page of another, a page file that `pages` does
 * not hold. `appDir` is the folder of the app router (`app`, `src/app`), read as it is. Throws when that folder or the help folder is
 * not there.
 */
export async function helpProblems({ pages, label }: Pick<Help, "pages" | "label">, appDir: string): Promise<string[]> {
  const screens = await screensOf(appDir);
  const files = (await readdir(await helpFolderOf(appDir))).flatMap((file) => PAGE_FILE.exec(file)?.[1] ?? []);
  const forgotten = files.filter((name) => name !== INDEX && !(name in pages)).sort(inOrder);
  return [
    ...Object.entries(pages).flatMap(([name, page]) =>
      pageProblems(page, label, screens).map((problem) => `${name}: ${problem}`),
    ),
    ...borrowedPages(pages, screens),
    ...forgotten.map((name) => `${name}: its file is in the help folder, not in the pages of defineHelp`),
  ];
}
