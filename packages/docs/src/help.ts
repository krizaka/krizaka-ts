/** The languages of a guide. Every sentence is written in both, or it does not compile. */
export const HELP_LOCALES = ["en", "fr"] as const;
export type HelpLocale = (typeof HELP_LOCALES)[number];

/**
 * A sentence in both languages. `[[shell.checkAction]]` quotes a label of the product by its key: the reader sees the words of the
 * button as they are today.
 */
export type HelpText = Readonly<Record<HelpLocale, string>>;

/** One page of the guide: one task of the person who reads it. */
export interface HelpTask {
  /** The task, as the reader would say it: « Vérifier un document ». */
  readonly title: HelpText;
  /** What the reader has at the end. */
  readonly result: HelpText;
  /** The screens whose help entry opens this page, by their address without the language: `/app/documents/[id]`. */
  readonly screens: readonly string[];
  /** What to do, in order. Empty when the page explains rather than guides. */
  readonly steps: readonly HelpText[];
  /** What the steps do not say: the limits, what happens to the data, what to do when it fails. */
  readonly notes?: readonly { readonly title: HelpText; readonly text: HelpText }[];
}

/** Writes a page: `export const page = task({ … })`, in `help/<page>.ts` of the product's web app. */
export const task = (page: HelpTask): HelpTask => page;

/**
 * The product's own words for a label, `undefined` when that language has none. It reads the dictionary, never the translator, which
 * returns the key of a missing message.
 */
export type LabelOf = (locale: HelpLocale, key: string) => string | undefined;

/** A page ready for `DocsHubPage`, `DocsArticlePage` and `Markdown` of @krizaka/ui. */
export interface HelpDocument {
  /** The name of the page: its file, its address, and what a ticket calls it. */
  readonly page: string;
  readonly href: string;
  readonly title: string;
  readonly description: string;
  /** The steps, then the notes; the title and the description are the article's own. */
  readonly markdown: string;
}

export interface Help {
  readonly base: string;
  readonly pages: Readonly<Record<string, HelpTask>>;
  readonly label: LabelOf;
  /** Every page in one language, in the order of `pages`. */
  readonly documents: (locale: HelpLocale) => HelpDocument[];
}

const QUOTED = /\[\[([^[\]]*)\]\]/g;

/** The keys of the labels a sentence quotes. */
export const labelsIn = (sentence: string): string[] => [...sentence.matchAll(QUOTED)].map(([, key = ""]) => key);

/** Does a sentence hold half a quote, `[[shell.check]`? The reader would see the key. */
export const hasHalfQuote = (sentence: string): boolean => /\[\[|\]\]/.test(sentence.replaceAll(QUOTED, ""));

/** The guide's own words. `contact` is the text of the link to the product's contact form, at the end of each page. */
export const HELP_WORDS: Readonly<Record<HelpLocale, { readonly title: string; readonly contact: string }>> = {
  en: { title: "Help", contact: "This page did not help you? Write to us." },
  fr: { title: "Aide", contact: "Cette page ne vous a pas aidé\u00A0? Écrivez-nous." },
};

/**
 * The guide of a product. `base` is its address without the language (`/help`), `pages` its index in reading order, each under the
 * name of its file. Nothing is checked here: `helpProblems` of `@krizaka/docs/check` does it in the product's tests.
 */
export function defineHelp({ base, pages, label }: Pick<Help, "base" | "pages" | "label">): Help {
  const documents = (locale: HelpLocale): HelpDocument[] => {
    const say = (text: HelpText) => text[locale].replaceAll(QUOTED, (_quote, key: string) => label(locale, key) ?? key);
    return Object.entries(pages).map(([page, { title, result, steps, notes = [] }]) => {
      const list = steps.map((step, i) => `${i + 1}. ${say(step)}`).join("\n");
      const sections = notes.map((note) => `## ${say(note.title)}\n\n${say(note.text)}`);
      const markdown = `${[list, ...sections].filter((part) => part !== "").join("\n\n")}\n`;
      return { page, href: `/${locale}${base}/${page}`, title: say(title), description: say(result), markdown };
    });
  };
  return { base, pages, label, documents };
}

/**
 * The page of each screen, for `helpHref` in the browser: no title, no sentence. A screen that several pages name has none, and its
 * help entry opens the contents.
 */
export function helpRoutes({ pages }: Pick<Help, "pages">): Record<string, string | null> {
  const routes: Record<string, string | null> = {};
  for (const [name, { screens }] of Object.entries(pages)) {
    for (const screen of new Set(screens)) routes[screen] = screen in routes ? null : name;
  }
  return routes;
}
