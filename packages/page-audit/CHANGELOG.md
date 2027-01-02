# @krizaka/page-audit

## 2.3.0

No changes in this release.

## 2.2.0

No changes in this release.

## 2.1.0

### Patch Changes

- 6f0f6ba: The `hardColors` check no longer counts an inline declaration that writes `light-dark()`: it holds both themes. A one-theme colour beside it is still counted.

## 2.0.0

### Major Changes

- 26cbfc9: One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
  The jump of the number asks nothing of your code: this change alters no export.
  
  - A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
  - A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
  - A breaking change in one package is a major of all of them.

## 0.8.3

### Patch Changes

- 79a6d53: SonarCloud smells cleared (second batch), behaviour unchanged: readonly sets, linear regular expressions, `replaceAll`, optional chains. The coverage reports now include the package's own `.js` / `.mjs` sources, and `@krizaka/org` keeps its default pictures and demo cast as JSON files. A contact e-mail address with an empty domain label (`a@b..c`) is no longer accepted by `@krizaka/coupons` and `@krizaka/mail`.

## 0.8.2

### Patch Changes

- 47608a3: Every app uses the `@krizaka` packages (krizaka-internal#3582). New `no-local-lib-copy` rule in an `app` set of the ast-grep pack: a function, class, type or `const` declared under a name a `@krizaka/*` package exports is refused (the names are generated from the packages' exports, `pnpm run gen:package-exports`; `// lib-allow: <reason>` for a port implementation). The « Krizaka first » dependency-cruiser preset now also generates `krizaka-first-<package>` rules from the libraries each package declares it wraps (`krizaka.facade` in its package.json, generated into `facades.json`): `@krizaka/storage` (`opendal`, `arctic`) and `@krizaka/page-audit` (`playwright-core`).

## 0.8.1

### Patch Changes

- a8e1138: No retired code name anywhere (founder, 2026-11-06, krizaka-internal#2659).
  
  - `@krizaka/org` 1.0.0: brand ids are the commercial names (`verikora`, `folioviv`, `sovkora`, `kridoc`); `OrgBrand.codeName` becomes `id`, `formerly` is gone; `CODE_NAMES` is the historic table (retired → id) and `brandOf(<retired>)` throws; `findCodeNames` and the `krizaka-code-names` bin refuse the retired names everywhere, in any case, with no allowed span (history: `CHANGELOG.md` is skipped); `org.products`, `org.family`, `apps/<id>.json` and `CastProduct` use the new ids; every product's runtime config points at `https://dev.<product>.com`.
  - `@krizaka/sovkora-client` replaces the engine client published under its former code name (deprecated): `createSovkoraClient`, `SovkoraClient`, `SovkoraError`, `SOVKORA_CODE` with `SOVKORA_*` codes.
  - `@krizaka/settings`: `displayNameSetting(id)` and the brand checks take the new ids. `@krizaka/config`: `no-hand-typed-family-name` names the products by their commercial names.

## 0.8.0

### Minor Changes

- c590935: `smallTargets`: a control (button, link outside a sentence, input, tab…) drawn under 44 px on a side fails the audit, listed with its size. Off by default; a page opts in with `smallTargets: true`.

## 0.7.0

### Minor Changes

- b3128f3: `controlOverlaps`: two interactive elements that share pixels on screen fail the audit (a control that cannot be clicked because another one covers it). Off by default; a page opts in with `controlOverlaps: true`.

## 0.6.0

### Minor Changes

- 0574265: `@krizaka/page-audit/journey`, the shared journey kit of ADR-017: the catalogue row and its check (`validateJourney`, `checkCatalogue`, `journeysByTag`, `budgetProblem`), a persona signed in once per worker (`personaSessions`), the seeded cast (`seededPersona`), the masks of dates and ids (`journeyMaskSelectors`), the video hooks of journeys that feed a product video (`videoContextOptions`, `videoFile`) and the flake policy (`assertNoRetries`, a capped `quarantine`).

## 0.5.1

### Patch Changes

- 02011b3: `@krizaka/page-audit/visual`: a first-paint capture (JavaScript off) no longer hangs for the test timeout: `settleForShot` does not inject the freeze style (Playwright cannot run a script in such a page); `animations: "disabled"` still freezes CSS animations.

## 0.5.0

### Minor Changes

- b120235: `@krizaka/page-audit/visual`: visual regression of the main journeys, one source for every app (krizaka/.github#375). `defineJourneyTests` registers one Playwright `toHaveScreenshot` test per journey × viewport (desktop, phone) × theme (light, dark) with a frozen clock, reduced motion, no View Transition, a fixed locale and time zone, masks for live values, a signed-in persona reused across captures, and a first-paint capture (JavaScript off, or a query held pending) for flashes like krizaka-ui#827.

## 0.4.0

### Minor Changes

- e23dcb2: `maps` check: an empty map fails the audit (a GL / Leaflet / `[data-kz-map]` box under 120 px on a side, a GL map with no canvas, a Leaflet map with no loaded tile; `maps: { required: true }` also fails a page that should draw one). Proven on its own fixtures in the self-test (krizaka-ts#199, akinaza#488).

## 0.3.1

### Patch Changes

- 8656e38: A token in a table cell is not « wrapped one character per line » because a taller neighbour stretches its row: the check measures the text's own lines, not the cell's box.

## 0.3.0

### Minor Changes

- 2da1174: The union of the dev-preview crawls (krizaka-ui#747): opt-in HTTP status, empty `<main>`, signed-in frame forced scroll, minimum action height, landmark wider than its box, page chrome (footer, nav), broken pictures, empty tiles and hard-coded inline colours; an optional axe step through `@krizaka/a11y-audit` with the repo's own baseline (the ratchet stays per repo); a crawl route source (`routesFromSitemap`), per-route `chrome` and `session` (stored state or sign-in), per-viewport heights, `ignoreConsole` and `attempts`.

## 0.2.0

### Minor Changes

- 216794b: New package: the page audit of every Krizaka app in one place (overflow, containment, overlap, cut columns, top chrome overlaps, closed `<details>` skipped, View Transitions neutralised, `auditContext`/`settle`), an `auditRoutes` API over routes x widths x themes, a `krizaka-page-audit` bin with a `--self-test` on fixtures. Ported from yomizaka with its tests (krizaka-ui#747).
