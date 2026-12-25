/* What the home states of the packages: how many, their versions, what the first one runs on. Pure (no I/O: the tests run it with Node's
   type stripping): the words are messages, every figure comes with the packages app/components/Home.tsx passes in. */

import { format } from "@krizaka/i18n";
import type { TranslationDictionary } from "@/lib/i18n";
import { HERO_PACKAGE } from "./install.ts";
import { localizedPath, type Locale } from "./locale.ts";
import type { PackageInfo } from "./packages.ts";
import { pair, typeset } from "./typography.ts";

type HomePackage = Pick<PackageInfo, "id" | "name" | "version" | "license" | "node">;

export interface PackageRow {
  name: string;
  what: string;
  /** The version npm lists, or that npm lists none. */
  version: string;
  /** The same under its label, for a phone. */
  hint: string;
  href: string;
}

export interface PackagesContent {
  title: string;
  lead: string;
  note: string;
  columns: { name: string; what: string; version: string };
  rows: PackageRow[];
}

/** The state of the library: only the packages npm lists are said to be there. */
export const stateOf = (words: TranslationDictionary["home"]["hero"], packages: readonly HomePackage[]): string[] => [
  words.stage,
  format(words.release, { count: packages.filter((one) => one.version).length }),
];

/** The facts beside the install line, of the package it installs. */
export function factsOf(dictionary: TranslationDictionary, packages: readonly HomePackage[]) {
  const words = dictionary.docs.facts;
  const shown = packages.find((one) => one.name === HERO_PACKAGE);
  if (!shown?.node) throw new Error(`home: ${HERO_PACKAGE} is not a public package with a Node.js version`);
  const [, floor] = /^>=\s*(\S+)$/.exec(shown.node) ?? [];
  return [
    { term: `${words.version} (${shown.name})`, details: shown.version ?? words.unpublished },
    { term: words.node, details: floor ? format(dictionary.home.install.orLater, { version: floor }) : shown.node },
    { term: words.license, details: shown.license },
  ];
}

const hookOf = (dictionary: TranslationDictionary, id: string): string => {
  const words = dictionary.packages[id as keyof TranslationDictionary["packages"]];
  if (!words) throw new Error(`messages: packages.${id}.hook is missing`);
  return words.hook;
};

/** Every public package as a row, under a title that counts them. */
export function packagesOf(
  dictionary: TranslationDictionary,
  packages: readonly HomePackage[],
  locale: Locale,
): PackagesContent {
  const words = dictionary.home.packages;
  const columns = dictionary.start.packagesTable;
  const { unpublished } = dictionary.docs.facts;
  return {
    title: format(words.title, { count: packages.length }),
    lead: words.lead,
    note: words.note,
    columns: { name: columns.package, what: columns.what, version: columns.version },
    rows: packages.map(({ id, name, version }) => ({
      name,
      what: typeset(hookOf(dictionary, id), locale),
      version: version ?? unpublished,
      hint: version ? pair(columns.version, version, locale) : unpublished,
      href: localizedPath(locale, `/${id}`),
    })),
  };
}
