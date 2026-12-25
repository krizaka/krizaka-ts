/* « What a package asks of you »: the title and the lines of that part of the guide (content/docs/start.mdx and start.fr.mdx), read
   from its own Markdown, so the home and the guide never say two things. */

import { readFileSync } from "node:fs";
import path from "node:path";
import type { Locale } from "./locale.ts";
import { typeset } from "./typography.ts";

const GUIDES: Record<Locale, string> = { en: "start.mdx", fr: "start.fr.mdx" };
/** A line of that part: a list item that opens on its rule in bold. */
const ITEM = "\n- **";
const HEADING = "\n## ";

export interface Asked {
  title: string;
  lines: string[];
}

/** The part of a guide that lists what a package asks; a guide without it stops the build. */
export function askedOf(guide: string, locale: Locale): Asked {
  const list = guide.indexOf(ITEM);
  const heading = guide.lastIndexOf(HEADING, list);
  if (list < 0 || heading < 0) throw new Error(`the guide (${locale}) no longer lists what a package asks`);
  const title = guide.slice(heading + HEADING.length).split("\n")[0];
  const [items] = guide.slice(list + 1).split("\n\n");
  return { title: `${typeset(title, locale)}.`, lines: items.split("\n- ").map((item) => plain(item, locale)) };
}

/** An item as a sentence: no Markdown, and a colon where the guide has a dash. */
function plain(item: string, locale: Locale): string {
  const words = item.replace(/^- /, "").replaceAll(/[*`]/g, "").replaceAll(/\s+/g, " ").trim();
  return typeset(words.replaceAll(" — ", locale === "fr" ? " : " : ": "), locale);
}

export const asked = (locale: Locale): Asked =>
  askedOf(readFileSync(path.join(process.cwd(), "content", "docs", GUIDES[locale]), "utf8"), locale);
