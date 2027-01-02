# @krizaka/opt-in

A list a person joins **by confirming an address**: a product's waiting list, a newsletter. The rules live here once; each product keeps its people **in its own database**.

- **nothing is stored before the click**: `request` gives a sealed link to mail and counts the request, with no address;
- a **confirmation** link expires; a **removal** link never does, and deletes the person;
- a removal also ends the confirmation links made before it. To know them, the list keeps a **keyed hash** of the address, never the address; it stops counting after `confirmHours` and is deleted at the next removal on that list;
- confirming twice keeps the **first** date and source, which are the proof of consent and the place in the queue;
- a link is **sealed** (AES-256-GCM): the address in it is unreadable without the secret, and it does nothing on another list;
- a **ceiling** per list, exact when several people confirm at once;
- **totals** by list and source (`requested`, `confirmed`), never an address.

```ts
import { createOptIn, dbOptInStore } from "@krizaka/opt-in";

const optIn = createOptIn({
  store: dbOptInStore(() => pool.connect()), // the tables of `optInSchema`, in the product's database
  clock: { now: () => new Date() },
  secret, // at least 32 characters
  previousSecrets: [], // the ones used before: removal links already mailed still open with them
  lists: ["waitlist"],
  sources: ["home", "linkedin"],
  maxMembers: 50_000,
  confirmHours: 48,
});

// 1. the form is posted, after its CAPTCHA and its rate limit
const asked = await optIn.request({ list: "waitlist", email, locale, source });
if (asked.ok) await mailTheLink(asked.email, asked.confirmToken, asked.confirmHours);

// 2. the link is opened
const joined = await optIn.confirm("waitlist", token); // ok, or: invalid | expired | full

// 3. the removal link of any later mail (optIn.leaveToken(member)) is opened
await optIn.leave("waitlist", token);
```

The tables come from `optInSchema` (`@krizaka/opt-in/schema`), composed into the product's migrations with `@krizaka/db`. Another store implements `OptInStore` and runs `optInStoreContract` (`@krizaka/opt-in/testkit`).

## Changing the secret

`previousSecrets` serves an ordinary change. A **stolen** secret is never kept there: whoever holds it makes valid links and reads the addresses in those already mailed. Take it out; the links made with it stop working, the removal links too, so the next mail carries a new one.

## The pages a link opens

- **Opening a link writes nothing.** The page shows a button, and only its `POST` calls `confirm` or `leave`: mail scanners open links on their own.
- A mail to a member carries `List-Unsubscribe` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058); that `POST` calls `leave`.
- Whoever holds the URL can use it: answer with `Referrer-Policy: no-referrer` and keep the token out of the logs.

The caller keeps the **CAPTCHA** and the **rate limit** (`@krizaka/rate-limit`), the **mails** (`@krizaka/email`, `@krizaka/mail`) and the words of the consent.
