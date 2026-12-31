import { utmValue } from "./utm";

/** `?visits=off` stops the count in this browser, on this site; `?visits=on` starts it again. */
const CHOICE_PARAM = "visits";
export const CHOICE_KEY = "krizaka-visits";
const OFF = "off";
const ON = "on";
/** Where the browser keeps the date of its last visit (`2026-12-30`), never sent. */
export const LAST_VISIT_KEY = "krizaka-visits-last";

export type Kept = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** What a visit is to its browser: the first of the month (so of the day too), the first of the day, or neither. */
export type FirstVisit = "month" | "day" | "";

export interface PageOpening {
  /** The host the page is served from. */
  host: string;
  /** `location.search`. */
  search: string;
  /** `document.referrer`. */
  referrer: string;
  /** How the page was opened (`PerformanceNavigationTiming.type`); undefined when the browser does not say. */
  navigation: string | undefined;
}

/** The previous address without its path: `https://www.linkedin.com`, `android-app://com.linkedin.android`, or nothing. */
function siteOf(referrer: string): { host: string; address: string } {
  if (!URL.canParse(referrer)) return { host: "", address: "" };
  const { protocol, host } = new URL(referrer);
  return { host, address: `${protocol}//${host}` };
}

/** What to send for this opening (a tag that is not a short slug is left out: it could hold a name or an address), or null when it is not an arrival on `siteHost`: another address, a page of the site before, a reload, the back button. */
export function arrivalOf(
  { host, search, referrer, navigation }: PageOpening,
  siteHost: string,
  first: FirstVisit,
): string | null {
  const from = siteOf(referrer);
  if (host !== siteHost || from.host === siteHost) return null;
  if (navigation === "reload" || navigation === "back_forward") return null;
  return JSON.stringify({
    referrer: from.address,
    source: utmValue(new URLSearchParams(search).get("utm_source")),
    first,
  });
}

/** Which first this visit is, from the date of the last one; `today` is the counter's day. */
export function firstVisitOf(last: string | null, today: string): FirstVisit {
  if (last === today) return "";
  return last?.slice(0, 7) === today.slice(0, 7) ? "day" : "month";
}

/** Keeps the refusal, after the date is erased; a storage that refuses the write cannot remember it: the next visit is then counted. */
function keepRefusal(storage: Kept | null): void {
  storage?.removeItem(LAST_VISIT_KEY);
  try {
    storage?.setItem(CHOICE_KEY, OFF);
  } catch {
    // This visit is refused all the same.
  }
}

/** Whether this browser asked not to be counted; the address of the page may set or clear that choice. A refusal forgets the last visit. */
export function countingRefused(search: string, storage: Kept | null): boolean {
  const asked = new URLSearchParams(search).get(CHOICE_PARAM);
  if (asked === OFF) keepRefusal(storage);
  if (asked === ON) storage?.removeItem(CHOICE_KEY);
  return asked === OFF || storage?.getItem(CHOICE_KEY) === OFF;
}
