import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { helpProblems } from "../src/check";
import { defineHelp, HELP_WORDS, helpRoutes, type HelpTask, type LabelOf, task } from "../src/index";

const DICTIONARY: Record<string, Record<string, string>> = {
  en: {
    "shell.check": "Check a document",
    "library.hint": "PDF or photo, 10 MB at most.",
    "library.left": "{count} left",
  },
  fr: {
    "shell.check": "Vérifier un document",
    "library.hint": "PDF ou photo, 10 Mo au plus.",
    "library.left": "Il en reste {count}",
  },
};
const label: LabelOf = (locale, key) => DICTIONARY[locale]?.[key];

const check = task({
  title: { en: "Check a document", fr: "Vérifier un document" },
  result: { en: "You get a report.", fr: "Vous obtenez un rapport." },
  screens: ["/app/check"],
  steps: [
    { en: "Press « [[shell.check]] ».", fr: "Appuyez sur « [[shell.check]] »." },
    { en: "Drop your file.", fr: "Déposez votre fichier." },
  ],
});

const guide = (pages: Record<string, HelpTask>, words = label) => defineHelp({ base: "/help", pages, label: words });

/** A web app on disk: its screens, by address, and the page files of its guide. */
function webApp(screens: readonly string[], pageFiles: readonly string[] = [], app = "app") {
  const root = mkdtempSync(path.join(tmpdir(), "help-"));
  const write = (file: string) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), "");
  };
  write("package.json");
  write("help/index.ts");
  for (const screen of screens) write(`${app}/${screen}/page.tsx`);
  for (const file of pageFiles) write(`help/${file}`);
  return path.join(root, app);
}

const SCREENS = ["[locale]/(app)/app/check", "[locale]/(app)/app/documents/[id]"];

describe("the documents of a guide", () => {
  it("a quoted label becomes the product's words", () => {
    const [english] = guide({ "check-a-document": check }).documents("en");
    const [french] = guide({ "check-a-document": check }).documents("fr");
    expect(english).toEqual({
      page: "check-a-document",
      href: "/en/help/check-a-document",
      title: "Check a document",
      description: "You get a report.",
      markdown: "1. Press « Check a document ».\n2. Drop your file.\n",
    });
    expect(french?.markdown).toBe("1. Appuyez sur « Vérifier un document ».\n2. Déposez votre fichier.\n");
    expect(french?.href).toBe("/fr/help/check-a-document");
  });

  it("notes become sections", () => {
    const page = task({
      ...check,
      steps: [],
      notes: [
        {
          title: { en: "Accepted files", fr: "Fichiers acceptés" },
          text: { en: "[[library.hint]]", fr: "[[library.hint]]" },
        },
        {
          title: { en: "If « [[shell.check]] » is grey", fr: "Si « [[shell.check]] » est gris" },
          text: { en: "Wait.", fr: "Attendez." },
        },
      ],
    });
    const [document] = guide({ "check-a-document": page }).documents("fr");
    expect(document?.markdown).toBe(
      "## Fichiers acceptés\n\nPDF ou photo, 10 Mo au plus.\n\n## Si « Vérifier un document » est gris\n\nAttendez.\n",
    );
  });

  it("keeps the order of the index, and speaks its own words in both languages", () => {
    const documents = guide({ "second-task": check, "first-task": check }).documents("en");
    expect(documents.map((d) => d.page)).toEqual(["second-task", "first-task"]);
    expect(HELP_WORDS.fr.title).toBe("Aide");
    expect(HELP_WORDS.fr.contact).toMatch(/^Cette page ne vous a pas aidé\s\? Écrivez-nous\.$/);
    expect(HELP_WORDS.en).toEqual({ title: "Help", contact: "This page did not help you? Write to us." });
  });

  it("a page needs both languages", () => {
    // @ts-expect-error a page without its French does not compile
    expect(task({ ...check, title: { en: "Check a document" } }).title.en).toBe("Check a document");
    // @ts-expect-error nor does a field nobody reads
    expect(task({ ...check, summary: "x" }).screens).toEqual(["/app/check"]);
  });
});

describe("the screens a guide leads from", () => {
  it("gives the page of each screen and nothing else of the page, no page when several name it", () => {
    const list = task({ ...check, screens: ["/app/check", "/app/documents/[id]"] });
    expect(helpRoutes(guide({ "check-a-document": check, "read-a-report": list }))).toEqual({
      "/app/check": null,
      "/app/documents/[id]": "read-a-report",
    });
  });
});

describe("what no longer matches the product", () => {
  it("is nothing when each page, label and screen is there", async () => {
    expect(await helpProblems(guide({ "check-a-document": check }), webApp(SCREENS, ["check-a-document.ts"]))).toEqual(
      [],
    );
  });

  it("a label that is missing or takes a parameter is refused", async () => {
    const says = (text: string, words = label) => {
      const page = task({
        ...check,
        notes: [{ title: { en: "Limits", fr: "Limites" }, text: { en: text, fr: text } }],
      });
      return helpProblems(guide({ "check-a-document": page }, words), webApp(SCREENS));
    };
    expect(await says("[[library.gone]]")).toEqual([
      "check-a-document: note 1, text: the label library.gone has no English words in the product",
      "check-a-document: note 1, text: the label library.gone has no French words in the product",
    ]);
    const onlyEnglish: LabelOf = (locale, key) =>
      locale === "fr" && key === "library.hint" ? undefined : label(locale, key);
    expect(await says("[[library.hint]]", onlyEnglish)).toEqual([
      "check-a-document: note 1, text: the label library.hint has no French words in the product",
    ]);
    expect(await says("[[library.left]]")).toEqual([
      "check-a-document: note 1, text: the label library.left takes a parameter (« {count} left »): quote another one",
      "check-a-document: note 1, text: the label library.left takes a parameter (« Il en reste {count} »): quote another one",
    ]);
    expect((await says("[[ library.hint ]]"))[0]).toContain("the label  library.hint  has no English words");
  });

  it("each gap is named with its page", async () => {
    const broken = task({
      title: { en: "Check a document", fr: " " },
      result: { en: "", fr: "Vous obtenez un rapport." },
      screens: ["/app/check", "/app/gone"],
      steps: [{ en: "Drop your file.", fr: "" }],
    });
    expect(
      await helpProblems(
        guide({ "check-a-document": broken }),
        webApp(SCREENS, ["check-a-document.ts", "forgotten.ts"]),
      ),
    ).toEqual([
      "check-a-document: title has no French text",
      "check-a-document: result has no English text",
      "check-a-document: step 1 has no French text",
      "check-a-document: the product has no screen /app/gone",
      "forgotten: its file is in the help folder, not in the pages of defineHelp",
    ]);
  });

  it("a quote with a bracket missing is named", async () => {
    const says = async (en: string) => {
      const page = task({ ...check, steps: [{ en, fr: "Déposez votre fichier." }] });
      return helpProblems(guide({ "check-a-document": page }), webApp(SCREENS));
    };
    const broken = "check-a-document: step 1: a quoted label lacks a bracket in English: write [[its.key]]";
    expect(await says("Press [[shell.check].")).toEqual([broken]);
    expect(await says("Press [shell.check]].")).toEqual([broken]);
    expect(await says("Press [[shell.check]] or [[library.hint].")).toEqual([broken]);
    expect(await says("Press [[shell.check]] [once].")).toEqual([]);
  });

  it("a page that says nothing, and a label made of spaces, are named", async () => {
    const problems = (page: HelpTask, words = label) =>
      helpProblems(guide({ "check-a-document": page }, words), webApp(SCREENS));
    const nothing = ["check-a-document: it has no step and no note"];
    expect(await problems(task({ ...check, steps: [] }))).toEqual(nothing);
    expect(await problems(task({ ...check, steps: [], notes: [] }))).toEqual(nothing);
    expect(await problems(check, () => "  ")).toEqual([
      "check-a-document: step 1: the label shell.check has no English words in the product",
      "check-a-document: step 1: the label shell.check has no French words in the product",
    ]);
  });

  it("a page file the index does not hold is named, whatever its extension or its folder", async () => {
    const files = [
      "check-a-document.tsx",
      "late.tsx",
      "account/close.ts",
      "constructor.ts",
      "help.test.tsx",
      "words.json",
    ];
    expect(await helpProblems(guide({ "check-a-document": check }), webApp(SCREENS, files))).toEqual([
      "account/close: its file is in the help folder, not in the pages of defineHelp",
      "constructor: its file is in the help folder, not in the pages of defineHelp",
      "late: its file is in the help folder, not in the pages of defineHelp",
    ]);
  });

  it("a language folder that is not [locale] is refused by its name", async () => {
    const app = webApp(["[lang]/(app)/app/check", "[lang]/lessons/[language]", "(site)/[lang]/about"]);
    expect(await helpProblems(guide({ "check-a-document": check }), app)).toEqual([
      "the language folder is [lang]: name it [locale], the help entry of a screen knows no other",
    ]);
  });

  it("an optional catch-all is refused", async () => {
    const app = webApp([...SCREENS, "[locale]/docs/[[...slug]]"]);
    expect(await helpProblems(guide({ "check-a-document": check }), app)).toEqual([
      "the screen /docs/[[...slug]] is an optional catch-all, which the help entry cannot read: use [...slug], and a page of its own for /docs",
    ]);
  });

  it("a screen that would open the page of another is named", async () => {
    const invoice = task({ ...check, screens: ["/app/[shop]/invoices/[id]"] });
    const app = webApp(["app/[shop]/invoices/[id]", "app/[shop]/invoices/new", "app/[shop]/invoices", "app/check"]);
    expect(await helpProblems(guide({ "read-an-invoice": invoice }), app)).toEqual([
      "read-an-invoice: it opens from the screen /app/[shop]/invoices/new, which no page names: add that screen to the page it belongs to",
    ]);
    const bill = task({ ...check, screens: ["/app/[shop]/invoices/new"] });
    expect(await helpProblems(guide({ "read-an-invoice": invoice, "write-an-invoice": bill }), app)).toEqual([]);
  });

  it("reads the screens as the app router does, and finds the help folder of an app under src", async () => {
    const page = task({ ...check, screens: ["/", "/app/check", "/studios/[key]", "/docs/[...slug]"] });
    const app = webApp(
      ["(home)", "app/@panel/check", "studios/[key]", "docs/[...slug]", "_lab/app/hidden"],
      ["check-a-document.ts", "late.ts", "help.test.ts"],
      "src/app",
    );
    expect(await helpProblems(guide({ "check-a-document": page }), app)).toEqual([
      "late: its file is in the help folder, not in the pages of defineHelp",
    ]);
    const hidden = task({ ...check, screens: ["/_lab/app/hidden"] });
    expect(await helpProblems(guide({ "check-a-document": hidden, late: check }), app)).toEqual([
      "check-a-document: the product has no screen /_lab/app/hidden",
    ]);
  });

  it("never answers « all is well » about an app it did not find", async () => {
    const nowhere = path.join(tmpdir(), "no-such-app", "app");
    await expect(helpProblems(guide({ "check-a-document": check }), nowhere)).rejects.toThrow(/no-such-app/);
    const empty = webApp(["_lab/app/hidden"]);
    await expect(helpProblems(guide({ "check-a-document": check }), empty)).rejects.toThrow(/no screen .* in .*app$/);
    const app = webApp(SCREENS);
    const bare = path.join(path.dirname(app), "nested", "app");
    mkdirSync(bare, { recursive: true });
    writeFileSync(path.join(path.dirname(bare), "package.json"), "");
    writeFileSync(path.join(bare, "page.tsx"), "");
    await expect(helpProblems(guide({ "check-a-document": check }), bare)).rejects.toThrow(/no help folder/);
  });
});
