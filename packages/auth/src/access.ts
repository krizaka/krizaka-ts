/**
 * Who may come in to a running product: one closed set every product shares, closed unless its environment says otherwise.
 * Pure functions: the product reads its environment's value (`APP_ACCESS`) and passes the string.
 */

/** The three states of a running product. */
export const ACCESS = {
  /** Nobody signs in, signs up or calls the API: the public pages alone. */
  closed: "closed",
  /** Accounts exist by invitation; the public sign-up stays shut. */
  invitation: "invitation",
  /** Anybody may sign up. */
  open: "open",
} as const;
export type Access = (typeof ACCESS)[keyof typeof ACCESS];

/** Every way into a product that a closed one shuts. */
export const DOOR = {
  signIn: "sign-in",
  signUp: "sign-up",
  invitedSignUp: "invited-sign-up",
  passwordReset: "password-reset",
  emailVerification: "email-verification",
  session: "session",
  apiKey: "api-key",
  tokenLink: "token-link",
  webhook: "webhook",
  oauthCallback: "oauth-callback",
  guest: "guest",
  download: "download",
} as const;
export type Door = (typeof DOOR)[keyof typeof DOOR];

/** The stable code of a door refused because the product is not open. */
export const ACCESS_CLOSED = "ACCESS_CLOSED";

const STATES: readonly Access[] = Object.values(ACCESS);

/**
 * The access an environment asks for. It fails closed: a forgotten or misspelt value never opens a product.
 * @param raw the environment's value; case and surrounding spaces do not matter
 * @returns the state, `closed` when the value is absent, empty or unknown
 */
export function parseAccess(raw: string | null | undefined): Access {
  const wanted = raw?.trim().toLowerCase();
  return STATES.find((state) => state === wanted) ?? ACCESS.closed;
}

const BY_INVITATION: ReadonlySet<Door> = new Set(Object.values(DOOR).filter((door) => door !== DOOR.signUp));

/** Whether a door is open: none when closed, all but the public sign-up by invitation (a door outside the set stays shut), all when open. */
export function doorOpen(access: Access, door: Door): boolean {
  if (access === ACCESS.open) return true;
  return access === ACCESS.invitation && BY_INVITATION.has(door);
}

/** The answer of a shut door: an RFC 9457 problem. */
export interface AccessRefusal {
  status: 403;
  headers: { "content-type": "application/problem+json"; "cache-control": "no-store" };
  body: { type: "about:blank"; title: string; status: 403; code: typeof ACCESS_CLOSED };
}

/** What a shut door answers. No `Retry-After`: nothing says when it opens, so a client must not come back on its own. */
export function accessRefusal(): AccessRefusal {
  return {
    status: 403,
    headers: { "content-type": "application/problem+json", "cache-control": "no-store" },
    body: { type: "about:blank", title: "This product is not open yet.", status: 403, code: ACCESS_CLOSED },
  };
}
