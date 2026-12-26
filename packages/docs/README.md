# @krizaka/docs

The user guide of a Krizaka product: one page per task, in French and in English, typed files beside the product's code. The design:
[docs/design/manual.md](../../docs/design/manual.md).

- A page is a task of the person who reads it, not a screen: « Vérifier un document ». It says the result, the steps and the limits.
- A button is quoted by its key, `[[shell.check]]`: the guide shows the product's own words, and follows them when they change.
- One function finds the page of a screen; another says, in the product's tests, what no longer matches the product.
- It draws nothing: the pages are Markdown for `DocsHubPage`, `DocsArticlePage` and `Markdown` of `@krizaka/ui`. No dependency.

## Write a page

```ts
// help/check-a-document.ts
import { task } from "@krizaka/docs";

export const page = task({
  title: { en: "Check a document", fr: "Vérifier un document" },
  result: { en: "You get a report.", fr: "Vous obtenez un rapport." },
  screens: ["/app/check"], // the screens whose help entry opens this page, without the language
  steps: [
    { en: "Press « [[shell.check]] ».", fr: "Appuyez sur « [[shell.check]] »." },
    { en: "Drop your file.", fr: "Déposez votre fichier." },
  ],
  notes: [
    {
      title: { en: "Accepted files", fr: "Fichiers acceptés" },
      text: { en: "[[library.hint]]", fr: "[[library.hint]]" },
    },
  ],
});
```

A text without its French or its English does not compile. `steps: []` when the page explains rather than guides.

## The guide

```ts
// help/index.ts
import { defineHelp, type LabelOf } from "@krizaka/docs";
import { page as checkADocument } from "./check-a-document";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

/** The words at `shell.check` of the nested dictionary, never through the translator: undefined when they are missing. */
const label: LabelOf = (locale, key) => {
  const at = (part: unknown, name: string) => (part as Record<string, unknown> | undefined)?.[name];
  const words = key.split(".").reduce<unknown>(at, { en, fr }[locale]);
  return typeof words === "string" ? words : undefined;
};

export const help = defineHelp({
  base: "/help", // without the language
  pages: { "check-a-document": checkADocument }, // in reading order, each under the name of its file
  label,
});
```

- `help.documents(locale)`: each page as `{ page, href, title, description, markdown }`, in the order of `pages`.
- `HELP_WORDS[locale]`: the guide's own words, its title and the text of the link to the contact form.

## The help entry of a screen

```ts
// on the server: only the addresses go to the browser
const routes = helpRoutes(help); // { "/app/check": "check-a-document" }

// in the browser
import { helpHref } from "@krizaka/docs/link";
helpHref("/help", routes, "/fr/app/check"); // "/fr/help/check-a-document"
```

It leads to the contents when no page names the screen, or when several do. `[id]` matches one segment, `[...path]` the rest, and a
literal segment wins over a dynamic one.

An app built once per language, with the language as its `basePath`, writes its links without it: build them from `page`,
`/help/${page}`, not from `href`, or the reader gets `/fr/fr/help/…`.

## Keep it true

```ts
// help/help.test.ts
import { helpProblems } from "@krizaka/docs/check";

expect(await helpProblems(help, "app")).toEqual([]); // the folder of the app router: "app", "src/app"
```

One sentence per gap, with its page:

- an empty text, a page without a step nor a note;
- a quoted label that is half written, `[[shell.check]`, that is missing or that takes a parameter;
- a screen that is gone, or one that no page names but whose address reads as another's (`/invoices/new` for `/invoices/[id]`): name it
  in the page it belongs to;
- a page file of the help folder, or below it, that `pages` does not hold: `help/` holds pages only, a helper file lives elsewhere;
- an address the help entry cannot read. The language folder of the app is `[locale]`, never `[lang]` or another name, and no screen is
  an optional catch-all, `[[...path]]`.

It throws when the app folder holds no screen or when there is no help folder: an empty answer means that something was read.
