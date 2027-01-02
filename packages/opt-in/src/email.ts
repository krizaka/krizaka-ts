import { isEmail } from "@krizaka/time";

// The signs that separate or quote addresses in a mail header: « a,b@example.com » would reach two people.
const HEADER_SIGN = /[<>()",;:\\]/;

/** The one spelling of an address: no space around it, lower case. */
export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

/** True for an address a list accepts, once normalized. */
export function isMailable(value: string): boolean {
  const email = normalizeEmail(value);
  return isEmail(email) && !HEADER_SIGN.test(email);
}
