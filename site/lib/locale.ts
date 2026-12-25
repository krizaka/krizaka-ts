/* The languages of the site and the addresses in each: English at the root, French under /fr/. No catalogue here, so a client
   component reads an address without carrying the words of every page. */

export type Locale = "en" | "fr";
export const LOCALES: readonly Locale[] = ["en", "fr"];
export const DEFAULT_LOCALE: Locale = "en";

/** The URL of a path in a language: English at the root, French under /fr. `path` starts with "/" (the root is "/"). */
export function localizedPath(locale: Locale, path: string): string {
  const clean = path === "/" ? "" : path.replace(/\/$/, "");
  return `${locale === "en" ? "" : "/fr"}${clean}/`;
}

/** The language of a URL path, and the path without its language prefix. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const m = /^\/fr(\/.*)?$/.exec(pathname);
  return m ? { locale: "fr", path: m[1] ?? "/" } : { locale: "en", path: pathname || "/" };
}
