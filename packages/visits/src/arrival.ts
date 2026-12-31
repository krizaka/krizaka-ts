import { localDay } from "@krizaka/intl/date";

/**
 * The one signal a page of a public site sends when a person arrives, counted by day and by network of origin (Grafana, dashboard
 * `krizaka-visits`). For a site with no server of its own: the counter is the Worker of krizaka-infra (`stacks/prod/visits`).
 * No cookie, no identifier, no page address. The browser keeps the date of its last visit, to say « first of the day » or « first
 * of the month » without ever sending that date, and the choice not to be counted, when asked.
 *
 * The counter adds the country, the device and the people only for a signal that says `first`: a site publishes the privacy text
 * that names them before, or with, this signal.
 */
// @fixed: the counter's public address, one owner for every site (its host also goes in a site's `connect-src`)
export const ARRIVALS_URL = "https://krizaka-visits.krizaka.workers.dev/arrivals";

/** `?visits=off` stops the count in this browser, on this site; `?visits=on` starts it again. */
const CHOICE_PARAM = "visits";
const CHOICE_KEY = "krizaka-visits";
const OFF = "off";
const ON = "on";
/** Where the browser keeps the date of its last visit (`2026-12-30`), never sent. */
const LAST_VISIT_KEY = "krizaka-visits-last";
// @fixed: the zone of the counter's day (krizaka-infra, modules/visits)
const COUNTER_ZONE = "America/Toronto";

type Kept = Pick<Storage, "getItem" | "setItem" | "removeItem">;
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

/** What to send for this opening, or null when it is not an arrival on `siteHost`: another address, a page of the site before, a reload, the back button. */
export function arrivalOf(
  { host, search, referrer, navigation }: PageOpening,
  siteHost: string,
  first: FirstVisit,
): string | null {
  const from = siteOf(referrer);
  if (host !== siteHost || from.host === siteHost) return null;
  if (navigation === "reload" || navigation === "back_forward") return null;
  return JSON.stringify({ referrer: from.address, source: new URLSearchParams(search).get("utm_source") ?? "", first });
}

/** Which first this visit is, from the date of the last one; `today` is the counter's day. */
export function firstVisitOf(last: string | null, today: string): FirstVisit {
  if (last === today) return "";
  return last?.slice(0, 7) === today.slice(0, 7) ? "day" : "month";
}

/** Whether this browser asked not to be counted; the address of the page may set or clear that choice. A refusal forgets the last visit. */
export function countingRefused(search: string, storage: Kept | null): boolean {
  const asked = new URLSearchParams(search).get(CHOICE_PARAM);
  if (asked === OFF) {
    storage?.setItem(CHOICE_KEY, OFF);
    storage?.removeItem(LAST_VISIT_KEY);
  }
  if (asked === ON) storage?.removeItem(CHOICE_KEY);
  return asked === OFF || storage?.getItem(CHOICE_KEY) === OFF;
}

/** The browser's storage, or null when it refuses it: the visit is then counted, and never as a first one. */
function openStorage(): Kept | null {
  try {
    const storage = globalThis.localStorage;
    storage.getItem(CHOICE_KEY);
    return storage;
  } catch {
    return null;
  }
}

/** Keeps the date of this visit; a full storage only makes the next one a first again. */
function keepVisit(storage: Kept | null, today: string): void {
  try {
    storage?.setItem(LAST_VISIT_KEY, today);
  } catch {
    // The visit is counted already.
  }
}

let signalled = false;

/**
 * Sends the arrival on `siteHost` at `now` in the background, once per loaded page however often a component mounts. A browser that
 * cannot, or a refusal, changes nothing on the page.
 */
export function signalArrival(siteHost: string, now: Date): void {
  if (signalled) return;
  signalled = true;
  try {
    const { host, search } = globalThis.location;
    if (host !== siteHost) return;
    const storage = openStorage();
    if (countingRefused(search, storage)) return;
    const [opening] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const today = localDay(now, COUNTER_ZONE);
    const first = storage === null ? "" : firstVisitOf(storage.getItem(LAST_VISIT_KEY), today);
    const arrival = arrivalOf(
      { host, search, referrer: document.referrer, navigation: opening?.type },
      siteHost,
      first,
    );
    if (arrival !== null && navigator.sendBeacon(ARRIVALS_URL, arrival)) keepVisit(storage, today);
  } catch {
    // Counting a visit is never worth an error on the page.
  }
}
