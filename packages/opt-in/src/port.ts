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

/** `outdated`: the link was made before the person left the list, so it no longer speaks for them. */
export const JOINED = { added: "added", renewed: "renewed", full: "full", outdated: "outdated" } as const;
export type Joined = (typeof JOINED)[keyof typeof JOINED];

/** What a confirmation is checked against, in the same transaction that writes the person. */
export interface JoinTerms {
  /** The most people the list holds. */
  max: number;
  /** When the confirmation link was made. */
  askedAt: Date;
  /** The marks this address may have left under. */
  marks: readonly string[];
}

/** A person who leaves: kept as a mark, a keyed hash, until the links made before are all expired. */
export interface Departure {
  list: string;
  email: string;
  mark: string;
  leftAt: Date;
  forgetAt: Date;
}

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
  /**
   * Adds a person; one already there keeps their date and source, the proof of consent and the place in the queue, and only changes
   * language. `full` when a new person would pass `max`, `outdated` when they left at or after `askedAt`; both exact under concurrency.
   */
  join(member: Member, terms: JoinTerms): Promise<Joined>;
  /** Deletes the person from this list only and keeps the mark; false when they were not on it. Forgets the marks past their date. */
  leave(departure: Departure): Promise<boolean>;
  totals(): Promise<Total[]>;
}
