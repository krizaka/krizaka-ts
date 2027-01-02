# @krizaka/privacy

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

## 0.2.6

### Patch Changes

- Updated dependencies [dab0eff]
- Updated dependencies [82919a3]
  - @krizaka/db@0.4.0
  - @krizaka/time@0.3.0
  - @krizaka/settings@0.7.2

## 0.2.5

### Patch Changes

- 79a6d53: SonarCloud smells cleared (second batch), behaviour unchanged: readonly sets, linear regular expressions, `replaceAll`, optional chains. The coverage reports now include the package's own `.js` / `.mjs` sources, and `@krizaka/org` keeps its default pictures and demo cast as JSON files. A contact e-mail address with an empty domain label (`a@b..c`) is no longer accepted by `@krizaka/coupons` and `@krizaka/mail`.
- Updated dependencies [79a6d53]
  - @krizaka/settings@0.7.1

## 0.2.4

### Patch Changes

- Updated dependencies [a8e1138]
  - @krizaka/settings@0.7.0

## 0.2.3

### Patch Changes

- Updated dependencies [bc85231]
  - @krizaka/settings@0.6.0

## 0.2.2

### Patch Changes

- 2272b57: The READMEs, comments and published declarations no longer name the products that left the organisation (krizaka/.github#413, rule `no-departed-published`). The sources were cleaned in #262 with an empty changeset, so the published tarballs still carried the old text; this release replaces them. No behaviour change.
- Updated dependencies [2a7898c]
- Updated dependencies [2272b57]
  - @krizaka/time@0.2.0
  - @krizaka/settings@0.5.2

## 0.2.1

### Patch Changes

- Updated dependencies [0d19b64]
  - @krizaka/db@0.3.0
  - @krizaka/settings@0.5.1

## 0.2.0

### Minor Changes

- 9629401: The confidentiality incident register (Loi 25, ss. 3.5 to 3.8): `createIncidentRegister` (open, assess the risk of serious injury, record measures and the notices to the Commission and the people concerned, close, list and export the register by scope), `suggestSeriousInjury`, `registerToCsv`, `memoryIncidentStore` / `dbIncidentStore`, `incidentStoreContract` (testkit) and migration 2 of `privacySchema` (`privacy.incident`: an entry is kept five years from the day the enterprise became aware, and a closed entry is never edited).

## 0.1.1

### Patch Changes

- Updated dependencies [8210a9a]
  - @krizaka/settings@0.5.0

## 0.1.0

### Minor Changes

- e2e5ea3: New package (#59): privacy (Loi 25). Consents by purpose written once (a trigger refuses updates) with the notice version shown; `PrivacyContributor`, the port every module implements; `exportSubject` (one document, a part per contributor) and `requestExport` / `fulfilExport` (large exports through the outbox); `eraseSubject` (every contributor in one transaction, consents withdrawn, a request and an audit entry that name no one); `purge` with a retention per purpose; `auditContributor`; `privacySchema`; `@krizaka/privacy/settings` (`privacy.retention.<purpose>Days`) and `privacyStoreContract`.

### Patch Changes

- Updated dependencies [da6d980]
  - @krizaka/time@0.1.0
