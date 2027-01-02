# @krizaka/opt-in

A list a person joins **by confirming an address**: a product's waiting list, a newsletter. The rules live here once; each product keeps its people **in its own database**.

- **nothing is stored before the click**: `request` gives a signed link to mail and counts the request, with no address;
- a **confirmation** link expires; a **removal** link never does, and deletes the person;
- a link is bound to its **list**: it does nothing on another one;
- a **ceiling** per list, exact when several people confirm at once;
- **totals** by list and source (`requested`, `confirmed`), never an address.

```ts
import { createOptIn, dbOptInStore } from "@krizaka/opt-in";

const waitlist = createOptIn({
  store: dbOptInStore(() => pool.connect()), // the tables of `optInSchema`, in the product's database
  clock: { now: () => new Date() },
  secret, // at least 32 characters
  lists: ["folioviv"],
  sources: ["home", "linkedin"],
  maxMembers: 50_000,
  confirmHours: 48,
});

// 1. the form is posted, after its CAPTCHA and its rate limit
const asked = await waitlist.request({ list: "folioviv", email, locale, source });
if (asked.ok) await mailTheLink(asked.email, asked.confirmToken, asked.confirmHours);

// 2. the link is opened
const joined = await waitlist.confirm("folioviv", token); // ok, or: invalid | expired | full

// 3. the removal link of any later mail (waitlist.leaveToken(member)) is opened
await waitlist.leave("folioviv", token);
```

The tables come from `optInSchema` (`@krizaka/opt-in/schema`), composed into the product's migrations with `@krizaka/db`. Another store implements `OptInStore` and runs `optInStoreContract` (`@krizaka/opt-in/testkit`).

The caller keeps the **CAPTCHA** and the **rate limit** (`@krizaka/rate-limit`), the **mails** (`@krizaka/email`, `@krizaka/mail`) and the words of the consent.
