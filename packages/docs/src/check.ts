/**
 * What of a guide no longer matches its product (krizaka-internal#8394). It reads files, so it runs in the product's tests:
 * `expect(await helpProblems(help, "app")).toEqual([])`.
 */
import { access, readdir } from "node:fs/promises";
import path from "node:path";

import {
  hasHalfQuote,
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
/** A page of the guide, in the help folder or below it; a name with a dot, `help.test.ts`, is not one. */
const PAGE_FILE = /^([^.]+)\.tsx?$/;
const INDEX = "index";
/** A message that is not complete by itself: an ICU argument (`{count}`) or a tag the product fills (`<link>`). */
const PARAMETER = /\{|<\w/;

const inOrder = (a: string, b: string) => a.localeCompare(b);

const LANGUAGE_FOLDER = "[locale]";
/** The other names a language folder goes by. Only the first folder of an address is one: `/lessons/[language]` is a screen. */
const OTHER_LANGUAGE_FOLDERS: ReadonlySet<string> = new Set(["[lang]", "[language]", "[lng]", "[loc]", "[i18n]"]);
const isLanguage = (folder: string) => folder === LANGUAGE_FOLDER || OTHER_LANGUAGE_FOLDERS.has(folder);

/** Is the folder part of an address? Not a group `(app)` nor a slot `@panel`. */
const isInAddress = (folder: string) => folder !== "." && !/^\(.*\)$/.test(folder) && !folder.startsWith("@");

/** The screens the app router answers, each by the folders of its address, the language included: a folder `_private` answers none. */
async function screensOf(app: string): Promise<string[][]> {
  const files = await readdir(app, { recursive: true, encoding: "utf8" });
  const folders = files
    .filter((file) => SCREEN_FILE.test(path.basename(file)))
    .map((file) => path.dirname(file).split(path.sep));
  const routed = folders.filter((parts) => !parts.some((part) => part.startsWith("_")));
  if (routed.length === 0) throw new Error(`no screen (page.tsx) in ${app}`);
  return routed.map((parts) => parts.filter(isInAddress));
}

/** The address of a screen, without the language. */
const addressOf = ([first = "", ...rest]: string[]) => `/${(isLanguage(first) ? rest : [first, ...rest]).join("/")}`;

/** What the help entry cannot read in the addresses of the app, whatever the guide says. */
function addressProblems(folders: readonly string[][], screens: ReadonlySet<string>): string[] {
  const languages = new Set(folders.flatMap(([first = ""]) => (OTHER_LANGUAGE_FOLDERS.has(first) ? [first] : [])));
  const optional = [...screens].filter((screen) => screen.includes("[[..."));
  return [
    ...[...languages].map(
      (name) => `the language folder is ${name}: name it ${LANGUAGE_FOLDER}, the help entry of a screen knows no other`,
    ),
    ...optional.map((screen) => {
      const [parent = "", rest = ""] = screen.split("/[[...");
      const required = `[...${rest.slice(0, -1)}`;
      return `the screen ${screen} is an optional catch-all, which the help entry cannot read: use ${required}, and a page of its own for ${parent || "/"}`;
    }),
  ];
}

/** The page files below the help folder that `pages` does not hold. */
async function forgottenPages(pages: Help["pages"], help: string): Promise<string[]> {
  const files = await readdir(help, { recursive: true, encoding: "utf8" });
  const names = files.flatMap((file) => PAGE_FILE.exec(file.split(path.sep).join("/"))?.[1] ?? []);
  return names.filter((name) => name !== INDEX && !Object.hasOwn(pages, name)).sort(inOrder);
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
  const half = hasHalfQuote(sentence)
    ? [`: a quoted label lacks a bracket in ${LANGUAGES[locale]}: write [[its.key]]`]
    : [];
  const labels = labelsIn(sentence).flatMap((key) => {
    const words = label(locale, key)?.trim();
    if (!words) return [`: the label ${key} has no ${LANGUAGES[locale]} words in the product`];
    return PARAMETER.test(words) ? [`: the label ${key} takes a parameter (« ${words} »): quote another one`] : [];
  });
  return [...half, ...labels];
}

function pageProblems(page: HelpTask, label: LabelOf, screens: ReadonlySet<string>): string[] {
  const gaps = sentencesOf(page).flatMap(([where, text]) =>
    HELP_LOCALES.flatMap((locale) => gapsOf(text[locale], locale, label).map((gap) => `${where}${gap}`)),
  );
  const gone = page.screens
    .filter((screen) => !screens.has(screen))
    .map((screen) => `the product has no screen ${screen}`);
  const saysNothing = page.steps.length === 0 && (page.notes ?? []).length === 0;
  return [...gaps, ...(saysNothing ? ["it has no step and no note"] : []), ...gone];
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
 * One sentence per gap between a guide and its product, empty when there is none: a text missing in one language, a page that says
 * nothing, a quoted label that is half written, that the product no longer has or that needs a value, a screen that is gone or that
 * opens the page of another, a page file that `pages` does not hold, an address the help entry cannot read. `appDir` is the folder of
 * the app router (`app`, `src/app`), read as it is. Throws when it holds no screen or when there is no help folder: an empty answer
 * means that something was read.
 */
export async function helpProblems({ pages, label }: Pick<Help, "pages" | "label">, appDir: string): Promise<string[]> {
  const folders = await screensOf(appDir);
  const screens = new Set(folders.map(addressOf));
  const forgotten = await forgottenPages(pages, await helpFolderOf(appDir));
  return [
    ...addressProblems(folders, screens),
    ...Object.entries(pages).flatMap(([name, page]) =>
      pageProblems(page, label, screens).map((problem) => `${name}: ${problem}`),
    ),
    ...borrowedPages(pages, screens),
    ...forgotten.map((name) => `${name}: its file is in the help folder, not in the pages of defineHelp`),
  ];
}
