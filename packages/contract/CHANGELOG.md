# @krizaka/contract

## 2.3.0

No changes in this release.

## 2.2.0

No changes in this release.

## 2.1.0

No changes in this release.

## 2.0.0

### Major Changes

- 26cbfc9: One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
  The jump of the number asks nothing of your code: this change alters no export.
  
  - A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
  - A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
  - A breaking change in one package is a major of all of them.

## 0.1.0

### Minor Changes

- 1e898dc: First release: `defineContract`, `expectContract`, `expectProviderAnswer`, `assertContract` and `fetchContract` assert one zod response schema in route tests, journeys, monitors and runtime fetch wrappers. A non-2xx, a 204 or empty body, non-JSON, a missing field, an undefined or NaN value, an empty string or an empty list fails with the field's path (never its value). Refs krizaka-internal#1971.
