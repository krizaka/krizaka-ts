import { localDay } from "@krizaka/intl/date";

import { isBot } from "./bots";
import { normalisePath } from "./path";
import { referrerDomain } from "./referrer";
import { DEFAULT_DAILY_ROW_CAP, type VisitRow, type VisitStore } from "./store";
import { utmValue } from "./utm";

/** What a request offers. The agent and the referer are read here and never kept; there is no address in this shape. */
export interface VisitInput {
  site: string;
  /** The path of the request (`/fr/story?x=1`). */
  path: string | null | undefined;
  referer?: string | null;
  userAgent?: string | null;
  /** The `utm_source` query value, read by the caller; kept only as a short slug (see `utmValue`), never the URL. */
  utmSource?: string | null;
  /** The `utm_campaign` query value, same rule: the publisher's tag a post's links carry. */
  utmCampaign?: string | null;
}

export interface RecordOptions {
  /** The IANA zone whose calendar day keys the visit (e.g. `America/Toronto`); the caller owns it, the package holds none. */
  timeZone: string;
  /** The site's own hosts: a referrer from them is no source. */
  ownHosts?: readonly string[];
  dailyRowCap?: number;
  /** Told of a store failure (log it, never the request). */
  onError?: (error: unknown) => void;
}

/** The row a request counts for, or `null` when it counts for nothing (a bot, a non-page). Pure. */
export function visitRowOf(
  input: VisitInput,
  now: Date,
  timeZone: string,
  ownHosts: readonly string[] = [],
): VisitRow | null {
  if (isBot(input.userAgent)) return null;
  const page = normalisePath(input.path);
  if (page === null) return null;
  return {
    site: input.site,
    page,
    day: localDay(now, timeZone),
    referrerDomain: referrerDomain(input.referer, ownHosts),
    utmSource: utmValue(input.utmSource),
    utmCampaign: utmValue(input.utmCampaign),
  };
}

/**
 * Counts one visit and never throws: a store that fails is reported to `onError` and the page goes on (fails closed on the count,
 * never on the page). Returns whether a count was written.
 */
export async function recordVisit(
  store: VisitStore,
  input: VisitInput,
  now: Date,
  options: RecordOptions,
): Promise<boolean> {
  try {
    const row = visitRowOf(input, now, options.timeZone, options.ownHosts);
    return row ? await store.count(row, options.dailyRowCap ?? DEFAULT_DAILY_ROW_CAP) : false;
  } catch (error) {
    options.onError?.(error);
    return false;
  }
}
