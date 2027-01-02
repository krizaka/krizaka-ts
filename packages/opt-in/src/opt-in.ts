import { addHours } from "@krizaka/time";

import { isMailable, normalizeEmail } from "./email";
import { createLinks, LINK_REFUSAL, type LinkRefusal, PURPOSE } from "./link";
import { type Clock, JOINED, type Locale, type OptInStore, type Total } from "./port";

/** The source kept when the page names one the product did not declare: a made-up name never reaches the table. */
export const OTHER_SOURCE = "other";

export const REFUSAL = { unknownList: "unknown-list", email: "email", full: "full" } as const;
export type Refusal = (typeof REFUSAL)[keyof typeof REFUSAL];

export interface OptInOptions {
  store: OptInStore;
  clock: Clock;
  /** Seals the links; at least 32 characters. */
  secret: string;
  /** The secrets used before this one. Keep each of them: the removal links already mailed open with them. */
  previousSecrets?: readonly string[];
  /** The lists this product keeps, such as `["folioviv"]`. */
  lists: readonly string[];
  /** Where an address may come from, such as `["home", "linkedin"]`. Anything else is counted as `other`. */
  sources: readonly string[];
  /** The most people one list holds. */
  maxMembers: number;
  /** How long a confirmation link works. */
  confirmHours: number;
}

export interface JoinRequest {
  list: string;
  email: string;
  locale: Locale;
  source?: string;
}

export type RequestResult =
  { ok: true; email: string; confirmToken: string; confirmHours: number } | { ok: false; reason: Refusal };

export type ConfirmResult =
  | { ok: true; email: string; locale: Locale; isNew: boolean; leaveToken: string }
  | { ok: false; reason: LinkRefusal | typeof REFUSAL.full; locale?: Locale };

export type LeaveResult = { ok: true; locale: Locale } | { ok: false; reason: LinkRefusal; locale?: Locale };

export interface OptIn {
  /** Makes the link to mail. Keeps no address; the answer never says whether the person is already on the list. */
  request(input: JoinRequest): Promise<RequestResult>;
  /** The confirmation link was opened: the person joins this list. Opening it twice changes nothing; after a removal, it is `expired`. */
  confirm(list: string, token: string): Promise<ConfirmResult>;
  /** The removal link was opened: the person is deleted from this list, and no confirmation link made before works any more. */
  leave(list: string, token: string): Promise<LeaveResult>;
  /** The removal token of a mail to a member. */
  leaveToken(member: { list: string; email: string; locale: Locale }): string;
  totals(): Promise<Total[]>;
}

/**
 * The rules of a list a person joins by confirming an address. The product keeps its CAPTCHA, its rate limit and its mails; it
 * calls `request`, mails the link, and hands the token of an opened link to `confirm` or `leave`.
 */
export function createOptIn(options: OptInOptions): OptIn {
  const { store, clock, lists, sources, maxMembers, confirmHours } = options;
  const links = createLinks(options);
  const leaveToken: OptIn["leaveToken"] = ({ list, email, locale }) =>
    links.make(PURPOSE.leave, list, { email: normalizeEmail(email), locale, source: OTHER_SOURCE });

  return {
    async request({ list, email: given, locale, source }) {
      if (!lists.includes(list)) return { ok: false, reason: REFUSAL.unknownList };
      if (!isMailable(given)) return { ok: false, reason: REFUSAL.email };
      if (await store.isFull(list, maxMembers)) return { ok: false, reason: REFUSAL.full };
      const email = normalizeEmail(given);
      const from = sources.find((known) => known === source) ?? OTHER_SOURCE;
      await store.countRequest(list, from);
      const confirmToken = links.make(PURPOSE.confirm, list, { email, locale, source: from });
      return { ok: true, email, confirmToken, confirmHours };
    },

    async confirm(list, token) {
      if (!lists.includes(list)) return { ok: false, reason: LINK_REFUSAL.invalid };
      const reading = links.read(PURPOSE.confirm, list, token);
      if (!reading.ok) return reading;
      const { email, locale } = reading.subject;
      const joined = await store.join(
        { ...reading.subject, list, consentedAt: clock.now() },
        { max: maxMembers, askedAt: reading.madeAt, marks: links.marksOf(list, email) },
      );
      if (joined === JOINED.outdated) return { ok: false, reason: LINK_REFUSAL.expired, locale };
      if (joined === JOINED.full) return { ok: false, reason: REFUSAL.full, locale };
      return {
        ok: true,
        email,
        locale,
        isNew: joined === JOINED.added,
        leaveToken: leaveToken({ list, email, locale }),
      };
    },

    async leave(list, token) {
      const reading = links.read(PURPOSE.leave, list, token);
      if (!reading.ok) return reading;
      const { email, locale } = reading.subject;
      const [mark = ""] = links.marksOf(list, email);
      const leftAt = clock.now();
      await store.leave({ list, email, mark, leftAt, forgetAt: addHours(leftAt, confirmHours) });
      return { ok: true, locale };
    },

    leaveToken,
    totals: () => store.totals(),
  };
}
