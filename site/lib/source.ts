/* The documentation: one Fumadocs collection (content/docs), `page.mdx` in English and `page.fr.mdx` in French. */

import { loader } from "fumadocs-core/source";
import { docs } from "@/.source/server";
import { DEFAULT_LOCALE, getDictionary, LOCALES, type Locale } from "./i18n";

export const source = loader({
  baseUrl: "/",
  source: docs.toFumadocsSource(),
  i18n: { languages: [...LOCALES], defaultLanguage: DEFAULT_LOCALE, parser: "dot", hideLocale: "default-locale" },
});

export const pagesOf = (locale: Locale) => source.getPages(locale);
export const treeOf = (locale: Locale) => source.getPageTree(locale);

/** The pages as the documentation groups them (content/docs/meta.json): what the search lists before a word is typed. The pages before
    the first group title are under the site's name. */
export interface GuideGroup {
  title: string;
  guides: { title: string; url: string }[];
}

export function guideGroups(locale: Locale): GuideGroup[] {
  const groups: GuideGroup[] = [{ title: getDictionary(locale).site.name, guides: [] }];
  for (const node of treeOf(locale).children) {
    if (node.type === "separator") groups.push({ title: String(node.name), guides: [] });
    if (node.type === "page") groups.at(-1)?.guides.push({ title: String(node.name), url: node.url });
  }
  return groups.filter((group) => group.guides.length > 0);
}
