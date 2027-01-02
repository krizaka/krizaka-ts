# @krizaka/email-verification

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

## 0.1.2

### Patch Changes

- Updated dependencies [82919a3]
  - @krizaka/time@0.3.0

## 0.1.1

### Patch Changes

- Updated dependencies [2a7898c]
  - @krizaka/time@0.2.0

## 0.1.0

### Minor Changes

- 54fe743: New package: proof of an e-mail address for public forms (`createEmailVerification`): a 6-digit code valid 15 minutes, single use, 5 tries, kept as a salted hash; the action is held and released only after the code is confirmed. `memoryCodeStore`, `codeStoreContract` (`/testkit`), EN/FR `verificationMail`. Org rule `email-verification` (krizaka/.github#464).
