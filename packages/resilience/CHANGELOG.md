# @krizaka/resilience

## 2.3.0

### Patch Changes

- @krizaka/time@2.3.0

## 2.2.0

### Patch Changes

- @krizaka/time@2.2.0

## 2.1.0

### Patch Changes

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
  - @krizaka/time@2.0.0

## 0.1.1

### Patch Changes

- Updated dependencies [82919a3]
  - @krizaka/time@0.3.0

## 0.1.0

### Minor Changes

- 2bf7686: New package: `withTimeout` (whole call and first byte), `retrying` (full-jitter backoff, `Retry-After`, retry predicate, token-bucket budget) and `createCircuit`, lifted from `@krizaka/sovkora-client`. Clock, sleep, timer and random are injected.
