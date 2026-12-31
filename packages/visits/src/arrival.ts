import { localDay } from "@krizaka/intl/date";

import { arrivalOf, CHOICE_KEY, countingRefused, firstVisitOf, type Kept, LAST_VISIT_KEY } from "./arrival-rules";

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

// @fixed: the zone of the counter's day (krizaka-infra, modules/visits)
const COUNTER_ZONE = "America/Toronto";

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
