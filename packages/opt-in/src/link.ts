import { createHmac, timingSafeEqual } from "node:crypto";

import { addHours } from "@krizaka/time";

import { isMailable } from "./email";
import { type Clock, type Locale, LOCALES } from "./port";

export const PURPOSE = { confirm: "confirm", leave: "leave" } as const;
export type Purpose = (typeof PURPOSE)[keyof typeof PURPOSE];

export const LINK_REFUSAL = { invalid: "invalid", expired: "expired" } as const;
export type LinkRefusal = (typeof LINK_REFUSAL)[keyof typeof LINK_REFUSAL];

/** Who a link speaks for. */
export interface LinkSubject {
  list: string;
  email: string;
  locale: Locale;
  source: string;
}

/** `locale` is given for an expired link too, so the page that says so speaks the person's language. */
export type LinkReading = { ok: true; subject: LinkSubject } | { ok: false; reason: LinkRefusal; locale?: Locale };

/** What the token carries; `until` (epoch milliseconds) only on a confirmation. */
interface Payload extends LinkSubject {
  purpose: Purpose;
  until?: number;
}

const MIN_SECRET_LENGTH = 32;
// @fixed: a token holds one address and a few short names; anything longer was not made here
const MAX_TOKEN_LENGTH = 2048;

const isLocale = (value: unknown): value is Locale => LOCALES.some((locale) => locale === value);

function parse(encoded: string): Payload | null {
  try {
    const value = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<Payload> | null;
    const { list, email, locale, source, purpose, until } = value ?? {};
    if (typeof list !== "string" || typeof source !== "string" || typeof email !== "string") return null;
    if (!isMailable(email) || !isLocale(locale)) return null;
    if (purpose === PURPOSE.leave) return { list, email, locale, source, purpose };
    return purpose === PURPOSE.confirm && typeof until === "number"
      ? { list, email, locale, source, purpose, until }
      : null;
  } catch {
    return null; // not JSON: not a token of ours
  }
}

/**
 * The signed links of a list. A confirmation expires; a removal link never does, because every mail already sent carries one.
 * @param options.secret at least 32 characters, given by the product
 */
export function createLinks(options: { secret: string; clock: Clock; confirmHours: number }) {
  const { secret, clock, confirmHours } = options;
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new RangeError(`OPT_IN_WEAK_SECRET: the secret needs at least ${MIN_SECRET_LENGTH} characters`);
  }
  const signatureOf = (encoded: string) => createHmac("sha256", secret).update(encoded).digest();

  return {
    sign(purpose: Purpose, subject: LinkSubject): string {
      const { list, email, locale, source } = subject;
      const until = purpose === PURPOSE.confirm ? addHours(clock.now(), confirmHours).valueOf() : undefined;
      const payload: Payload = { list, email, locale, source, purpose, until };
      const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
      return `${encoded}.${signatureOf(encoded).toString("base64url")}`;
    },

    /** Reads a token for one purpose and one list: a genuine link of another list is `invalid` here. */
    read(purpose: Purpose, list: string, token: string): LinkReading {
      const invalid = { ok: false, reason: LINK_REFUSAL.invalid } as const;
      if (token.length > MAX_TOKEN_LENGTH) return invalid;
      const [encoded = "", signature = "", ...rest] = token.split(".");
      const given = Buffer.from(signature, "base64url");
      const expected = signatureOf(encoded);
      if (rest.length > 0 || given.length !== expected.length || !timingSafeEqual(given, expected)) return invalid;
      const payload = parse(encoded);
      if (payload?.purpose !== purpose || payload.list !== list) return invalid;
      const { email, locale, source, until } = payload;
      if (until !== undefined && clock.now().valueOf() > until) {
        return { ok: false, reason: LINK_REFUSAL.expired, locale };
      }
      return { ok: true, subject: { list, email, locale, source } };
    },
  };
}
