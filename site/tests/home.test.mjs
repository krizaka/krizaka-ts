import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { askedOf } from "../lib/guide.ts";
import { factsOf, packagesOf, stateOf } from "../lib/home.ts";

/* What the home states is read: from npm, a package.json, the guide. The built page is read by built/home.test.mjs. */
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const words = { en: JSON.parse(read("messages/en.json")), fr: JSON.parse(read("messages/fr.json")) };

const db = { id: "db", name: "@krizaka/db", version: "1.2.3", license: "Apache-2.0", node: ">=22" };
const time = { ...db, id: "time", name: "@krizaka/time", version: null };

test("a package npm does not list is not said to be there", () => {
  assert.equal(stateOf(words.en.home.hero, [db, time])[1], "The 1 packages are on npm, each at its own version.");
  const { title, rows } = packagesOf(words.fr, [db, time], "fr");
  assert.equal(title, "2 paquets, une portée npm.");
  assert.deepEqual(
    rows.map(({ version, hint, href }) => [version, hint, href]),
    [
      ["1.2.3", "Sur npm\u00a0: 1.2.3", "/fr/db/"],
      ["Pas encore sur npm", "Pas encore sur npm", "/fr/time/"],
    ],
  );
});

test("the facts are those of the package of the install line", () => {
  assert.deepEqual(
    factsOf(words.fr, [time, db]).map(({ term, details }) => [term, details]),
    [
      ["Version sur npm (@krizaka/db)", "1.2.3"],
      ["Node.js", "22 ou plus récent"],
      ["Licence", "Apache-2.0"],
    ],
  );
  assert.equal(factsOf(words.en, [{ ...db, node: "^22 || ^24" }])[1].details, "^22 || ^24", "a range said as it is");
  assert.throws(() => factsOf(words.en, [time]), /@krizaka\/db is not a public package/);
});

test("the guide's lines are set as sentences, whole", () => {
  const guide = [
    "## Avant",
    "",
    "## Ce qu'un paquet demande",
    "",
    "Une phrase : la suite.",
    "",
    "- **L'horloge** : une `Clock` — pas d'heure cachée,",
    "  jamais.",
    "- **Les refus** ont des codes ; stables.",
    "",
    "Après.",
  ].join("\n");
  assert.deepEqual(askedOf(guide, "fr"), {
    title: "Ce qu’un paquet demande.",
    lines: ["L’horloge\u00a0: une Clock\u00a0: pas d’heure cachée, jamais.", "Les refus ont des codes\u00a0; stables."],
  });
  assert.equal(askedOf("\n## A\n\n- **No** ORM — none.\n", "en").lines[0], "No ORM: none.");
  assert.throws(() => askedOf("## Rien\n\nUne phrase.\n", "fr"), /no longer lists/);
});

test("no figure is typed in the home's words or its code", () => {
  const typed = /\b\d+\.\d+\.\d+\b|\b\d+ (?:packages|paquets)\b|Node(?:\.js)? \d/;
  for (const locale of ["en", "fr"]) assert.doesNotMatch(JSON.stringify(words[locale].home), typed, locale);
  for (const file of ["app/components/Home.tsx", "app/components/PackageRows.tsx", "lib/home.ts", "lib/guide.ts"])
    assert.doesNotMatch(read(file), typed, file);
});
