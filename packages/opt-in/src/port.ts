import type { Clock } from "@krizaka/db";

export type { Clock };

/** The language a person reads: the language of the mails they get. */
export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];

/** A person who confirmed: the address, the list, and the proof of consent (when, and from where). */
export interface Member {
  list: string;
  email: string;
  locale: Locale;
  /** Where the address was given: a name the caller declared, or `other`. */
  source: string;
  consentedAt: Date;
}

export const JOINED = { added: "added", renewed: "renewed", full: "full" } as const;
export type Joined = (typeof JOINED)[keyof typeof JOINED];

/** What one list received from one source. Counts only: nothing here names a person. */
export interface Total {
  list: string;
  source: string;
  /** Confirmation links asked for, since the beginning. */
  requested: number;
  /** People on the list now. */
  confirmed: number;
}

/** Where the people and the counts are kept: one store per product, in the product's own database. */
export interface OptInStore {
  /** Counts one confirmation link asked for. No address is given to it. */
  countRequest(list: string, source: string): Promise<void>;
  /** True when the list holds `max` people. */
  isFull(list: string, max: number): Promise<boolean>;
  /** Adds a person, or renews the one already there; `full` when a new person would pass `max`, exact under concurrency. */
  join(member: Member, max: number): Promise<Joined>;
  /** Deletes the person from this list only; false when they were not on it. */
  leave(list: string, email: string): Promise<boolean>;
  totals(): Promise<Total[]>;
}
