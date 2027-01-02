# @krizaka/payments

## 2.3.0

### Patch Changes

- @krizaka/db@2.3.0
  - @krizaka/settings@2.3.0
  - @krizaka/time@2.3.0

## 2.2.0

### Patch Changes

- @krizaka/db@2.2.0
  - @krizaka/settings@2.2.0
  - @krizaka/time@2.2.0

## 2.1.0

### Patch Changes

- @krizaka/db@2.1.0
  - @krizaka/settings@2.1.0
  - @krizaka/time@2.1.0

## 2.0.0

### Major Changes

- 26cbfc9: One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
  The jump of the number asks nothing of your code: this change alters no export.
  
  - A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
  - A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
  - A breaking change in one package is a major of all of them.

### Patch Changes

- Updated dependencies [26cbfc9]
  - @krizaka/db@2.0.0
  - @krizaka/settings@2.0.0
  - @krizaka/time@2.0.0

## 0.9.0

### Minor Changes

- f0f286e: `secretKeyMode(secretKey)`: the one function that tells the mode of a processor key. Test mode is recognised by its prefix
  (`sk_test_`, `rk_test_`), everything else is live and refused by `ensureCatalogue` and `krizaka-payments-setup` without the
  owner's flag. `stripeCall` reads its `mode` from it.

### Patch Changes

- Updated dependencies [dab0eff]
- Updated dependencies [82919a3]
  - @krizaka/db@0.4.0
  - @krizaka/time@0.3.0
  - @krizaka/settings@0.7.2

## 0.8.0

### Minor Changes

- c2f1f98: `ensureCatalogue` finds a product by `metadata.product` and `metadata.kind` (new optional `CataloguePlan.kind`, default the lookup key), sets its name from the catalogue and reuses it when a lookup key moves, instead of creating a product per key.

## 0.7.3

### Patch Changes

- 79a6d53: SonarCloud smells cleared (second batch), behaviour unchanged: readonly sets, linear regular expressions, `replaceAll`, optional chains. The coverage reports now include the package's own `.js` / `.mjs` sources, and `@krizaka/org` keeps its default pictures and demo cast as JSON files. A contact e-mail address with an empty domain label (`a@b..c`) is no longer accepted by `@krizaka/coupons` and `@krizaka/mail`.
- Updated dependencies [79a6d53]
  - @krizaka/settings@0.7.1

## 0.7.2

### Patch Changes

- Updated dependencies [a8e1138]
  - @krizaka/settings@0.7.0

## 0.7.1

### Patch Changes

- Updated dependencies [bc85231]
  - @krizaka/settings@0.6.0

## 0.7.0

### Minor Changes

- 6bd4b0f: Stripe Connect Standard for products whose customers are merchants: `connectAdapter` (connected-account creation, Stripe-hosted onboarding link, account status, customers and SetupIntent card-saving on the connected account, direct charges and deposit holds with capture or release, refunds capped at what was paid, optional application fee), and `handleConnectWebhook`, the one platform Connect webhook (signature verified, events routed by `account`, applied once, handlers are the only writers of paid / refunded). Integer cents, injected clock, typed `PaymentsError` codes, no card data in any input, and the library never reads env.

## 0.6.0

### Minor Changes

- 089100a: A subscription checkout can start with free days (`CheckoutRequest.trialDays`, the processor's trial, 1 to 730 whole days, refused on a one-off payment), and the adapter declares `capabilities.trial` so a product refuses to promise free days on an adapter that would drop them. The product decides who gets a trial and in which mode of the processor.

## 0.5.0

### Minor Changes

- 70687cc: `subscription_changed` carries `cancelAtPeriodEnd`: true while the subscription is active but will not renew (the customer cancelled; the processor's `cancel_at_period_end`), false once it has ended. A product shows « Ends on <periodEnd> » instead of « Renews on ».

## 0.4.2

### Patch Changes

- Updated dependencies [2a7898c]
- Updated dependencies [2272b57]
  - @krizaka/time@0.2.0
  - @krizaka/settings@0.5.2

## 0.4.1

### Patch Changes

- Updated dependencies [0d19b64]
  - @krizaka/db@0.3.0
  - @krizaka/settings@0.5.1

## 0.4.0

### Minor Changes

- 73fd3a3: One-off per-item charge (#132): `PaymentsPort.charge({ key, customerId, amountMinor, currency, description, taxCode })` makes one invoice with one taxed line (Stripe Tax, tax behaviour exclusive), finalises and pays it with the saved payment method, every call keyed by `key`; a declined payment voids the invoice and throws `PAYMENTS_DECLINED`. `PaymentsPort.refund(ref, { key, amountMinor })` gives it back, by invoice or payment reference (`PAYMENTS_NO_PAYMENT` when an invoice holds none). `assertCharge`. A product's own fake of `PaymentsPort` gains the two methods.

### Patch Changes

- Updated dependencies [8210a9a]
  - @krizaka/settings@0.5.0

## 0.3.0

### Minor Changes

- 13f5fb8: `@krizaka/payments` moves to krizaka-ts (#55), same npm name, 0.2.2 to 0.3.0; krizaka-ui stops publishing it. The processor stays behind `PaymentsPort`. `checkout` takes `discount` (`DiscountTerms`: one processor coupon per `(couponId, termsVersion)`, remembered in `payments.discount`, sent as `discounts` next to automatic tax, never a promotion code), `idempotencyKey`, `metadata` and `expiresAt` (31 minutes to 24 hours), and answers `{ url, checkoutRef, expiresAt }`. Events: `checkout_expired` and `payment_refunded` (cumulative) are translated; `payment_paid` and `subscription_started` carry `checkoutRef`, `paymentRef`, `invoiceRef`, `amountTotal`, `amountDiscount`, `currency`, `metadata`. `applyOnceInTransaction` is the way (record and effect in one transaction, `payments.event`); `adoptPaymentEventsSql` moves a product's `payment_events`; `announcePayment` appends `evt.payment.*.v1` to the outbox. Also: `money`, `formatMoney`, `paymentsSchema`, `@krizaka/payments/settings` (`payments.webhookToleranceSeconds`), `@krizaka/payments/testkit`, `plansFromPrices`, repricing through `transfer_lookup_key`, and the setup's webhook now listens to expired and refunded.
