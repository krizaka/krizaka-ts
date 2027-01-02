import { createHmac, hkdfSync } from "node:crypto";

import { openBytes, sealBytes } from "@krizaka/storage/node";
import { addHours } from "@krizaka/time";

import { isMailable } from "./email";
import { type Clock, type Locale, LOCALES } from "./port";

export const PURPOSE = { confirm: "confirm", leave: "leave" } as const;
export type Purpose = (typeof PURPOSE)[keyof typeof PURPOSE];

export const LINK_REFUSAL = { invalid: "invalid", expired: "expired" } as const;
export type LinkRefusal = (typeof LINK_REFUSAL)[keyof typeof LINK_REFUSAL];

/** Who a link speaks for. */
export interface LinkSubject {
  email: string;
  locale: Locale;
  source: string;
}

/** What the token carries: when it was made, and `until` (both epoch milliseconds) only on a confirmation. */
interface Payload extends LinkSubject {
  at: number;
  until?: number;
}

/** `locale` is given for an expired link too, so the page that says so speaks the person's language. */
export type LinkReading =
  { ok: true; subject: LinkSubject; madeAt: Date } | { ok: false; reason: LinkRefusal; locale?: Locale };

const MIN_SECRET_LENGTH = 32;
// @fixed: a token holds one address and a few short names; anything longer was not made here
const MAX_TOKEN_LENGTH = 2048;
/** The first characters of a token: a later format takes another number, and this one stays readable. */
const FORMAT = "1.";

const isLocale = (value: unknown): value is Locale => LOCALES.some((locale) => locale === value);

/** One key per use, so a link and a departure mark never share one. */
const keyFrom = (secret: string, use: string): Uint8Array =>
  new Uint8Array(hkdfSync("sha256", secret, "", `krizaka.opt-in.${use}`, 32));

function parse(text: string): Payload | null {
  const { email, locale, source, at, until } = JSON.parse(text) as Partial<Payload>;
  if (typeof email !== "string" || typeof source !== "string" || typeof at !== "number") return null;
  if (!isMailable(email) || !isLocale(locale)) return null;
  return { email, locale, source, at, until };
}

/**
 * The sealed links of a list: the address inside is unreadable without the secret, and a link opens for its own list and purpose
 * only. A confirmation expires; a removal link never does, because every mail already sent carries one.
 * @param options.secret at least 32 characters, given by the product; it makes every new link
 * @param options.previousSecrets the secrets used before: they still open the links already mailed, and make none
 */
export function createLinks(options: {
  secret: string;
  previousSecrets?: readonly string[];
  clock: Clock;
  confirmHours: number;
}) {
  const { secret, previousSecrets = [], clock, confirmHours } = options;
  const secrets = [secret, ...previousSecrets];
  if (secrets.some((one) => one.length < MIN_SECRET_LENGTH)) {
    throw new RangeError(`OPT_IN_WEAK_SECRET: a secret needs at least ${MIN_SECRET_LENGTH} characters`);
  }
  const linkKey = keyFrom(secret, "link");
  const linkKeys = secrets.map((one) => keyFrom(one, "link"));
  const markKeys = secrets.map((one) => keyFrom(one, "departure"));
  const contextOf = (purpose: Purpose, list: string) => `${FORMAT}${purpose}.${list}`;

  function open(context: string, sealed: Uint8Array): Payload | null {
    for (const key of linkKeys) {
      try {
        return parse(openBytes(sealed, key, context).toString("utf8"));
      } catch {
        // not sealed with this key: the next one is tried
      }
    }
    return null;
  }

  return {
    make(purpose: Purpose, list: string, { email, locale, source }: LinkSubject): string {
      const now = clock.now();
      const until = purpose === PURPOSE.confirm ? addHours(now, confirmHours).valueOf() : undefined;
      const payload: Payload = { email, locale, source, at: now.valueOf(), until };
      const sealed = sealBytes(Buffer.from(JSON.stringify(payload)), linkKey, contextOf(purpose, list));
      return `${FORMAT}${sealed.toString("base64url")}`;
    },

    /** Reads a token for one purpose and one list: a genuine link of another list is `invalid` here. */
    read(purpose: Purpose, list: string, token: string): LinkReading {
      const isOurs = token.length <= MAX_TOKEN_LENGTH && token.startsWith(FORMAT);
      const sealed = Buffer.from(token.slice(FORMAT.length), "base64url");
      const payload = isOurs ? open(contextOf(purpose, list), sealed) : null;
      if (!payload) return { ok: false, reason: LINK_REFUSAL.invalid };
      const { email, locale, source, at, until } = payload;
      if (until !== undefined && clock.now().valueOf() > until) {
        return { ok: false, reason: LINK_REFUSAL.expired, locale };
      }
      return { ok: true, subject: { email, locale, source }, madeAt: new Date(at) };
    },

    /** The marks an address that left may be kept under, the current secret's first: a keyed hash, which names nobody. */
    marksOf: (list: string, email: string): string[] =>
      markKeys.map((key) =>
        createHmac("sha256", key)
          .update(JSON.stringify([list, email]))
          .digest("hex"),
      ),
  };
}
