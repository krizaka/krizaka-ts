# @krizaka/rate-limit

## 0.3.2

### Patch Changes

- Updated dependencies [dab0eff]
- Updated dependencies [82919a3]
  - @krizaka/db@0.4.0
  - @krizaka/time@0.3.0
  - @krizaka/settings@0.7.2

## 0.3.1

### Patch Changes

- Updated dependencies [a8e1138]
  - @krizaka/settings@0.7.0

## 0.3.0

### Minor Changes

- b6191f4: A global ceiling per action, whatever the address: `global` and `globalWindowSeconds` in the limits and in `rateLimitSettings`, one shared counter `global:<action>`, refusals with `scope: "global"` (status 503, `Retry-After`), `onTrip(action)` once per window, and a global scope that fails closed when the store errors (`globalFailOpen` to opt out).

## 0.2.2

### Patch Changes

- Updated dependencies [bc85231]
  - @krizaka/settings@0.6.0

## 0.2.1

### Patch Changes

- 2272b57: The READMEs, comments and published declarations no longer name the products that left the organisation (krizaka/.github#413, rule `no-departed-published`). The sources were cleaned in #262 with an empty changeset, so the published tarballs still carried the old text; this release replaces them. No behaviour change.
- Updated dependencies [2a7898c]
- Updated dependencies [2272b57]
  - @krizaka/time@0.2.0
  - @krizaka/settings@0.5.2

## 0.2.0

### Minor Changes

- 2f05dfc: `@krizaka/rate-limit/turnstile`: `createTurnstileVerifier` checks a Cloudflare Turnstile token server-side (siteverify) and fails closed: no secret, no token, a refusal, a wrong hostname or action, a replayed token, a timeout or an unreachable service all refuse. Single-use, injected clock and fetch (krizaka-com#464).

## 0.1.2

### Patch Changes

- Updated dependencies [0d19b64]
  - @krizaka/db@0.3.0
  - @krizaka/settings@0.5.1

## 0.1.1

### Patch Changes

- Updated dependencies [8210a9a]
  - @krizaka/settings@0.5.0

## 0.1.0

### Minor Changes

- 1018570: New package (#54): `createLimiter` (fixed windows per address and per subject for each action, the semantics of the copies Yomizaka, Akinaza and a former product carried), `memoryLimitStore` and `dbLimitStore` (one atomic upsert in `rate_limit.bucket`, exact under concurrency), `rateLimitSchema`, `RateLimited` (429 with `Retry-After`), `@krizaka/rate-limit/settings` (the limits as `limits.<action>.perIp|perSubject|windowSeconds` settings) and `limitStoreContract`.

### Patch Changes

- Updated dependencies [da6d980]
  - @krizaka/time@0.1.0
