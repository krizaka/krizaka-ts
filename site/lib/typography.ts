/* The words the site reads elsewhere (the guide, a package's one line), set as the home's own messages are. */

import type { Locale } from "./locale";

const NO_BREAK_SPACE = "\u00a0";

/** The typographic apostrophe, and in French a no-break space beside a colon, a semicolon and quotation marks. */
export function typeset(text: string, locale: Locale): string {
  const curly = text.replaceAll(/(?<=\p{L})'(?=\p{L})/gu, "’");
  return locale === "fr" ? curly.replaceAll(/ (?=[:;?!»])|(?<=«) /g, NO_BREAK_SPACE) : curly;
}

/** « Label : value », as each language writes it. */
export const pair = (label: string, value: string, locale: Locale): string =>
  typeset(locale === "fr" ? `${label} : ${value}` : `${label}: ${value}`, locale);
