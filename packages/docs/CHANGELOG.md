# @krizaka/docs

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

## 0.2.0

### Minor Changes

- 7bc2faf: The user guide of a product, by task: `task`, `defineHelp`, `helpRoutes` and `HELP_WORDS`; `@krizaka/docs/link` finds the page of a screen; `@krizaka/docs/check` says what no longer matches the product. It replaces the manual by screen: `screen`, `manualDocuments`, `manualMarkdown`, `slugOf`, `ManualError` and `@krizaka/docs/extract` are gone. No product used them.

## 0.1.1

### Patch Changes

- 79a6d53: SonarCloud smells cleared (second batch), behaviour unchanged: readonly sets, linear regular expressions, `replaceAll`, optional chains. The coverage reports now include the package's own `.js` / `.mjs` sources, and `@krizaka/org` keeps its default pictures and demo cast as JSON files. A contact e-mail address with an empty domain label (`a@b..c`) is no longer accepted by `@krizaka/coupons` and `@krizaka/mail`.

## 0.1.0

### Minor Changes

- 547b2c9: New package `@krizaka/docs`: the user manual generated at build from the code (krizaka-internal#3644). A `manual.ts` beside each screen (`screen({ … })`, French and English) is read from the product's TypeScript program and checked against its route handlers, the input fields of its schemas, its error and settings catalogues and its e2e journeys; `buildManual` throws `ManualError` (`MANUAL_INCOMPLETE`) on any gap, and `manualDocuments` writes the pages for `DocsArticlePage` and `Markdown` of `@krizaka/ui`.
