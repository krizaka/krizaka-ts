# @krizaka/webhooks

## 2.3.0

### Patch Changes

- @krizaka/db@2.3.0
  - @krizaka/payments@2.3.0

## 2.2.0

### Patch Changes

- @krizaka/db@2.2.0
  - @krizaka/payments@2.2.0

## 2.1.0

### Patch Changes

- @krizaka/db@2.1.0
  - @krizaka/payments@2.1.0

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
  - @krizaka/payments@2.0.0

## 0.3.7

### Patch Changes

- Updated dependencies [dab0eff]
- Updated dependencies [f0f286e]
  - @krizaka/db@0.4.0
  - @krizaka/payments@0.9.0

## 0.3.6

### Patch Changes

- Updated dependencies [c2f1f98]
  - @krizaka/payments@0.8.0

## 0.3.5

### Patch Changes

- 79a6d53: SonarCloud smells cleared (second batch), behaviour unchanged: readonly sets, linear regular expressions, `replaceAll`, optional chains. The coverage reports now include the package's own `.js` / `.mjs` sources, and `@krizaka/org` keeps its default pictures and demo cast as JSON files. A contact e-mail address with an empty domain label (`a@b..c`) is no longer accepted by `@krizaka/coupons` and `@krizaka/mail`.
- Updated dependencies [79a6d53]
  - @krizaka/payments@0.7.3

## 0.3.4

### Patch Changes

- Updated dependencies [6bd4b0f]
  - @krizaka/payments@0.7.0

## 0.3.3

### Patch Changes

- Updated dependencies [089100a]
  - @krizaka/payments@0.6.0

## 0.3.2

### Patch Changes

- Updated dependencies [70687cc]
  - @krizaka/payments@0.5.0

## 0.3.1

### Patch Changes

- 97106c5: Depends on `@krizaka/payments` through `workspace:^` (it was `^0.1.0`, which stopped matching the repository when payments reached 0.4.0 and stopped `changeset version`).
- Updated dependencies [0d19b64]
  - @krizaka/db@0.3.0
  - @krizaka/payments@0.4.1

## 0.3.0

### Minor Changes

- 273c554: `webhooksSchema`: the webhooks tables as a `@krizaka/db` module, version 1 byte-identical to `webhooksMigration`'s SQL (a product adopts with no DDL change). `Query` is `@krizaka/db`'s, re-exported under the same name. `webhooksMigration` is deprecated (#51).

### Patch Changes

- Updated dependencies [273c554]
  - @krizaka/db@0.2.0

## 0.2.0

### Minor Changes

- 2dc4032: Signing and verification are `@krizaka/payments`' own (one implementation of the scheme, no copy).

## 0.1.0

### Minor Changes

- 39c4656: First release: signatures and their verification, the endpoint address rules, outgoing endpoints / queue / delivery with retries and a log, incoming events applied once, the PostgreSQL migration.
