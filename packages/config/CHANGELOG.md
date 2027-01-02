# @krizaka/config

## 2.3.0

### Minor Changes

- 0704fe7: `@krizaka/config/dependency-cruiser`: `withOptions({ layers })` holds the layers of the family's standard (domain, application, ports, persistence, adapters, entry, client, features), each with a named rule. A repository that declares no layer sees no change. `krizaka-known-violations` refuses a declared layer that matches no file, unless it says why it is empty.

## 2.2.0

No changes in this release.

## 2.1.0

### Minor Changes

- 445db90: `krizaka-export-guard --origin <url>` with the public routes (`--route <path>`, repeated, or `--routes <file.json>`) applies the export rules to a running site; a route that does not answer 200 is a finding. The folder input is unchanged. The guard finds the code names and the status in the installed `@krizaka/org` again (its entry is for `import` only).

### Patch Changes

- ede945b: The access of a running product, defined once: `ACCESS` (`closed`, `invitation`, `open`), `DOOR` (the twelve ways in), `parseAccess` (absent, empty or unknown is `closed`), `doorOpen` and `accessRefusal` (403 `application/problem+json`, `ACCESS_CLOSED`). The lint rule of `@krizaka/config` that refuses a local copy of a package's names knows them.
- 424d90a: `@krizaka/visits/arrival`: `signalArrival(host, now)` lets a site with no server signal an arrival to the family's visit counter, once per loaded page, and says whether it is the browser's first of the day or of the month. The date of the last visit stays in the browser; `?visits=off` stops the count there. No cookie, no identifier. The lint rule of `@krizaka/config` that refuses a local copy of a package's names knows its names.

## 2.0.0

### Major Changes

- 26cbfc9: One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
  The jump of the number asks nothing of your code: this change alters no export.
  
  - A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
  - A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
  - A breaking change in one package is a major of all of them.

### Minor Changes

- 26cbfc9: `krizaka-workspace-guard` also holds one version per repository: in a workspace that publishes two packages or more with Changesets, it
  refuses a public package that is outside the `fixed` group or listed in `ignore`, a second group, and two versions in the group when no
  changeset waits to align them.

## 0.31.0

### Minor Changes

- 5bf9d8f: `krizaka-family`: the steps of a release for a repository that releases its packages together. It reads what is still to release from the git tags, waits until npm serves every version, says what remains after a publish that stopped, and writes one GitHub release for the family.

## 0.30.0

### Minor Changes

- 82919a3: The time ast-grep rules now fix with `@krizaka/time` (never date-fns) and the codemod ships as the `krizaka-sg-fix` bin; `@krizaka/time` exports `hoursToMilliseconds` and `minutesToMilliseconds`. The bin reads the files it rewrites from ast-grep's own JSON output, so it runs outside a git repository and calls no command from the PATH.

## 0.29.3

### Patch Changes

- ee8af83: The export guard skips the amounts inside an element marked `data-demo` whose subtree shows a visible « exemple » / « example » label, in the HTML and in the React flight payloads, by a linear scan with no allow-list of amounts. The same amount outside fails, and a `data-demo` subtree without the label fails (`demo-label`) and keeps its amounts as findings.

## 0.29.2

### Patch Changes

- 319c5d9: The export guard reads every form of React flight reference in a page payload as a reference, not a price: a reference with a property path (`"$25:props:org:footer"`) and every prefix (`$L`, `$@`, `$F`, `$S`, `$D`, `$n`, `$Q`…), by a linear scan with no list of amounts; a visible amount or product licence line still fails.

## 0.29.1

### Patch Changes

- c6cca39: The export guard reads React flight references (`"$1"`, `"$L2"`) in page payloads as references, not prices, and accepts the licence of the @krizaka/org catalogue in a data payload; a visible licence line or amount still fails.

## 0.29.0

### Minor Changes

- d7f3e23: `krizaka-export-guard <dir> --product <id>` (and `@krizaka/config/export-guard`): refuses a product's public static export that carries a sign-in link, a `dev.` host, a retired code name, an e-mail outside `/privacy`, an amount outside the allowed list, « Bientôt » / « Soon » on an offer, a licence name other than the repo's, or a status different from `@krizaka/org` (krizaka-internal#4148).

## 0.28.4

### Patch Changes

- 65a5870: `readPages(pages)` reads document pages through Sovkora's one authenticated door (`POST /api/v1/document-reads`): 1 to 12 pages (`image` bytes, at most 2 MB, and `kind`: `pdf-scan`, `screenshot` or `photo`), checked before any call, and one reading per page back, in order, with its text, its lines and boxes, the reader and version that read it, and what it cost (`costMicros`) and took (`latencyMs`). The reader is Sovkora's routing, never the product's. An edge answer of 413 is now `SOVKORA_INPUT`, like 400 and 422.
  
  `@krizaka/config`: the `no-local-lib-copy` rule names the new `@krizaka/sovkora-client` exports (`readPages`'s types and bounds), regenerated from the packages.

## 0.28.3

### Patch Changes

- f282b66: `no-local-lib-copy` knows `publicOnlyFetch` of `@krizaka/storage/node`.

## 0.28.2

### Patch Changes

- 2bf7686: The `no-local-lib-copy` rule knows the new `@krizaka/resilience` (a local copy of a retry, timeout or breaker points to it).

## 0.28.1

### Patch Changes

- 9cf78f9: `no-local-lib-copy` lists the new `@krizaka/organize` export `tagListOf` (regenerated by `gen:package-exports`).

## 0.28.0

### Minor Changes

- 0726903: Add `krizaka-catalog/v1`: the JSON Schema of the catalogue every Krizaka library ships in its artifact (`@krizaka/config/catalog/schema.json`) and `catalogProblems()` (`@krizaka/config/catalog`), a dependency-free checker that reads the schema itself (krizaka-internal#3947).

## 0.27.2

### Patch Changes

- 83dc87c: The `no-local-lib-copy` rule lists the new `@krizaka/org` exports (`renderSurface`, `checkSurface`, `SURFACES`), regenerated by `gen:package-exports` (krizaka-internal#3914).

## 0.27.1

### Patch Changes

- e8cfd68: `krizaka-seo-family --dev-host`: the run no longer crashes on `consoleMode` read before its declaration; a CLI test runs the mode end to end (krizaka-internal#3899).

## 0.27.0

### Minor Changes

- f87faba: `krizaka-seo-family --dev-host --index off`: the contract of a development host that serves its pages (robots Disallow, noindex, canonical and hreflang on the www host; no sitemap, llms.txt or JSON-LD rule), krizaka-internal#3899.

## 0.26.2

### Patch Changes

- 79a6d53: SonarCloud smells cleared (second batch), behaviour unchanged: readonly sets, linear regular expressions, `replaceAll`, optional chains. The coverage reports now include the package's own `.js` / `.mjs` sources, and `@krizaka/org` keeps its default pictures and demo cast as JSON files. A contact e-mail address with an empty domain label (`a@b..c`) is no longer accepted by `@krizaka/coupons` and `@krizaka/mail`.

## 0.26.1

### Patch Changes

- 1def1c1: Regenerate the no-local-ui-copy rule for @krizaka/ui 4.7.0 (`gen:ui-names`). Refs krizaka-internal#3721.

## 0.26.0

### Minor Changes

- 2ba6d17: Add `@krizaka/config/env-spec`: `checkEnvSpec` (the env schema against the deploy spec's `envs`, with a `notDeclared` map of key → reason) and `readAppSpecEnvs` (a DigitalOcean App spec file read into its `envs` per component), so no app keeps its own copy (krizaka-internal#3650).

### Patch Changes

- 5922e5f: no-local-ui-copy lists the names @krizaka/ui 4.6.0 exports (regenerated with gen:ui-names).

## 0.25.0

### Minor Changes

- 47608a3: Every app uses the `@krizaka` packages (krizaka-internal#3582). New `no-local-lib-copy` rule in an `app` set of the ast-grep pack: a function, class, type or `const` declared under a name a `@krizaka/*` package exports is refused (the names are generated from the packages' exports, `pnpm run gen:package-exports`; `// lib-allow: <reason>` for a port implementation). The « Krizaka first » dependency-cruiser preset now also generates `krizaka-first-<package>` rules from the libraries each package declares it wraps (`krizaka.facade` in its package.json, generated into `facades.json`): `@krizaka/storage` (`opendal`, `arctic`) and `@krizaka/page-audit` (`playwright-core`).

## 0.24.0

### Minor Changes

- 8db66ca: `no-raw-control` also refuses a raw `<form>`: the message names `@krizaka/ui/form` (founder, 2026-11-14: « form elle doit utiliser cet import »).
- f74633d: Two rules in the `web` set make every app use `@krizaka/ui`: `no-raw-control` (a raw `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>` or `<dialog>` is refused, the message names the component to import) and `no-local-ui-copy` (a component declared locally under a name `@krizaka/ui` exports is refused; the names are generated from its exports with `pnpm run gen:ui-names`). A legitimate case takes a written `// ui-allow: <reason>`. Refs krizaka-internal#3569.

## 0.23.0

### Minor Changes

- cdae69c: New ast-grep rule `no-raw-video` in the `web` set: a JSX `<video>` or `createElement("video")` is refused in favour of the `@krizaka/ui` media components (`MediaCarousel`, `VideoPlayer`, `VerticalVideo`, `PausableLoop`, `media-player`). A product records its current count once with `sg:ratchet:update`; the count only goes down.

## 0.22.0

### Minor Changes

- c582d08: New bin `krizaka-hooks`, the one git hook chain of every Krizaka repository (ADR-026). `krizaka-hooks install`, run by a repository's `prepare`, points `core.hooksPath` at three shims: pre-commit scans the staged diff with gitleaks, commit-msg checks the Co-authored-by trailers against the org's public allow-list, pre-push runs the repository's checks, declared in `package.json` under `krizaka.hooks` (default: its `precheck` script). Machine extensions in `~/.config/krizaka/hooks.d/<hook>/` run after the steps. Idempotent; a clone without the package still pushes (CI stays the last word).

## 0.21.0

### Minor Changes

- a8e1138: No retired code name anywhere (founder, 2026-11-06, krizaka-internal#2659).
  
  - `@krizaka/org` 1.0.0: brand ids are the commercial names (`verikora`, `folioviv`, `sovkora`, `kridoc`); `OrgBrand.codeName` becomes `id`, `formerly` is gone; `CODE_NAMES` is the historic table (retired → id) and `brandOf(<retired>)` throws; `findCodeNames` and the `krizaka-code-names` bin refuse the retired names everywhere, in any case, with no allowed span (history: `CHANGELOG.md` is skipped); `org.products`, `org.family`, `apps/<id>.json` and `CastProduct` use the new ids; every product's runtime config points at `https://dev.<product>.com`.
  - `@krizaka/sovkora-client` replaces the engine client published under its former code name (deprecated): `createSovkoraClient`, `SovkoraClient`, `SovkoraError`, `SOVKORA_CODE` with `SOVKORA_*` codes.
  - `@krizaka/settings`: `displayNameSetting(id)` and the brand checks take the new ids. `@krizaka/config`: `no-hand-typed-family-name` names the products by their commercial names.

## 0.20.0

### Minor Changes

- 7e0107b: Two `web` ast-grep rules (krizaka/krizaka-internal#754): `no-hand-made-footer` (a raw `<footer>`: every site and app renders `SiteFooter` of @krizaka/ui with `org`) and `no-hand-typed-family-name` (« Krizaka UI », « Krizaka TS », « Technologies Krizaka », « Krizaka Yomizaka »… typed in code: names come from `org.family` of @krizaka/org). Repositories adopting the `web` set record their current count in their sg ratchet; it only goes down.
- 28efe91: Four fail-closed ast-grep rules in the `core` set: `no-fail-open-secret`, `no-bare-skip`, `no-unchecked-sent-log` and `no-swallowed-catch-success`, each with its rule tests. They read scripts, tools and tests (`.mjs` too). Refs krizaka-internal#1972.

## 0.19.0

### Minor Changes

- 2f1cd43: ast-grep: four rules of the coding standard (the `krizaka-engineering` skill). Core: `no-long-function` (a function body over 60 lines), `no-hand-money-math` (`cents / 100`, `amount * 100`: `formatMoney` of @krizaka/intl), `no-hand-intl-format` (`new Intl.DateTimeFormat` / `NumberFormat`, `toLocaleDateString`: @krizaka/intl). Web: `no-raw-fetch-in-client` (`fetch` in a `"use client"` file: `krizakaFetch` in `useQuery` / `useMutation` of @krizaka/query). A repository records each at its count when it bumps (`npx krizaka-sg-ratchet --update`); the counts only go down.

## 0.18.0

### Minor Changes

- 8110f8e: `krizaka-edit-check` formats the edited file with the repository's Prettier (ts, tsx, js, jsx, mjs, cjs, json, css) before the ESLint check, when the repository has adopted it (the binary and a `prettier.config.*`). Silent: formatting is never a finding. Rule `formatter`, krizaka/.github#427.
  
  The `typescript` peer range is `^5 || ^6`, so a repository on TypeScript 6 can install the package for its Prettier config alone (npm refused the install on `typescript@6`).

## 0.17.0

### Minor Changes

- 2a7898c: Code rules (krizaka/.github#422): `krizakaCodeRules` (curly all, max-depth 2, max-nested-callbacks 3, no-console in runtime code; also in `krizakaStack` as `codeRules`), per-rule `code/<rule>` counters in `krizaka-ratchet`, and two ast-grep `core` rules: `no-sync-fs-in-runtime` and `no-hand-written-validation-regex`.

### Patch Changes

- 2272b57: The READMEs, comments and published declarations no longer name the products that left the organisation (krizaka/.github#413, rule `no-departed-published`). The sources were cleaned in #262 with an empty changeset, so the published tarballs still carried the old text; this release replaces them. No behaviour change.

## 0.16.0

### Minor Changes

- 44ab6c5: `krizaka-workspace-guard`: a bin that fails when a package of a pnpm workspace depends on another package of the same workspace through a registry range instead of `workspace:` (the guard that lived in krizaka-ts `scripts/workspace-ranges.test.mjs`, extracted for every pnpm workspace; krizaka/.github#388).

## 0.15.0

### Minor Changes

- 3b98609: `krizaka-edit-check <file>`, a bin for the coding agents' `PostToolUse` hook (ADR-015 §7): TypeScript runs the repository's ESLint on the one file, Java runs the pinned PMD (checksummed, cached once under `~/.cache/krizaka`) with the Krizaka rules, never Maven. Findings on stderr with exit 2; silent on a timeout (10 s budget) or when the tool is not there yet.

## 0.14.1

### Patch Changes

- 8b55915: ESLint ignores the temporary `tsup.config.bundled_*` file tsup writes next to a build, so a lint running beside a build no longer crashes with ENOENT.

## 0.14.0

### Minor Changes

- 9148481: ast-grep `web` set: `no-hardcoded-default-media` refuses a hard-coded `people/defaults`, `defaults/v<n>/` or `krizaka-defaults` path; default media come from `@krizaka/org` (krizaka-ts#134, akinaza#411).

## 0.13.0

### Minor Changes

- ad78b4e: Ship the shared ast-grep rule pack (`ast-grep/{core,web,html}` with their `rule-tests`), the `krizaka-sg-ratchet` bin and the `krizaka-seo-family` bin, so no repository keeps a copy of `sg-ratchet.mjs`, of the rules or of `check-seo-family.mjs` (ADR-013).

## 0.12.0

### Minor Changes

- 9fc230c: `krizakaStack()` enables the whole `eslint-plugin-sonarjs` recommended set (the engine of SonarCloud's JS/TS rules), so a Sonar finding fails at lint time (ADR-013, krizaka/.github#333, krizaka-ts#164). New option `sonar: "error" | "warn" | "off"` (default `"error"`; a repository with debt passes `"warn"`). Test files are not part of it. Fifteen rules that duplicate ESLint core, typescript-eslint, tsc or eslint-config-next are turned off explicitly with a reason (`SONAR_OFF`, `@krizaka/config/eslint/sonar`). `krizaka-ratchet` counts every rule: a `sonar` total plus one `sonarjs/<rule>` counter per rule with a violation; `--update` records them, a first violation of a rule that had none fails, `cognitive-complexity` keeps its own counter. Rules that need type information (S2871 `no-alphabetical-sort`, `deprecation`…) only fire when the lint runs with `projectService`.

## 0.11.1

### Patch Changes

- 45d545e: `krizaka-ratchet --update` keeps the counters of the file it does not measure (a repository's own, e.g. `pageTemplate`) as recorded instead of dropping them silently, and names them in its report. It still never raises a count (krizaka/.github#319).

## 0.11.0

### Minor Changes

- a4da09a: Sonar's cognitive complexity (S3776, threshold 15) at lint time: `krizakaStack()` adds `sonarjs/cognitive-complexity` (error by default, `complexity: "warn"` for a repository with debt) and `krizaka-ratchet` a `cognitiveComplexity` counter that freezes existing violations and fails any increase (krizaka/.github#319).

## 0.10.0

### Minor Changes

- 524ebfb: New `krizaka-server-client-boundary` (and `@krizaka/config/server-client-boundary`): the server/client boundary guard every Next.js App Router app owes (yomizaka#457). It walks what the server renders (pages, layouts, routes, then the local modules they import, down to a `"use client"` file) and fails when one imports a function (a lowercase export) from a `"use client"` module of `@krizaka/*`, which crashes the page with React error #441 and which neither unit tests nor `next build` see. `--root`, `--app`, `--alias` (read from tsconfig `@/*`), `--scope`.

## 0.9.1

### Patch Changes

- ced0546: Fixes the broken 0.9.0 (published from the stale copy in krizaka-ui, without `krizaka-known-violations` and the
  covered-domains and dependency-cruiser presets). krizaka-ts is the single source of `@krizaka/config`: the React-effects
  rules of krizaka-ui#767 are ported here. `krizakaStack()` gains `krizaka/no-async-in-effect` and
  `krizaka/no-derived-state-in-effect` (errors by default, `effects: "warn"` while a repository has debt), and
  `krizaka-ratchet` counts them (`asyncInEffect`, `derivedStateInEffect`). Use `>=0.9.1`.

## 0.8.1

### Patch Changes

- 7a0026a: `not-to-dev-dep` no longer flags a package that is also a `peerDependency`: a library declares it for its consumer and keeps a devDependency to test with (krizaka-ts#57).

## 0.8.0

### Minor Changes

- ffb6698: `@krizaka/config` now lives in krizaka-ts (the quality kit is not UI), with its history. Same name, same exports, same behaviour; the repository, bug tracker and homepage links change. Releases are published from krizaka-ts.
- 695192d: « Krizaka first » (krizaka-ui#609, #612): the covered-domains map (`covered-domains.json`, dates, i18n, query, icons, ui: each names its Krizaka home and the refused imports) and the dependency-cruiser preset generated from it, one `krizaka-first-<domain>` rule per domain, with `no-circular`, `not-to-unresolvable` and `not-to-dev-dep`. The message names the Krizaka home and says « Missing function? add it to the package first. ». `.withOptions({ exemptFrom })` for a monorepo's own packages. New `krizaka-known-violations` (`init`, `check`, `update`): a known-violations baseline that only shrinks. New exports `@krizaka/config/covered-domains` and `/known-violations`; `dependency-cruiser` is now a dependency.
  
  **Breaking:** the ESLint rule `krizaka/no-direct-tanstack-import` is retired (and leaves `STACK_RULES`): the TanStack import is `krizaka-first-query` in dependency-cruiser, one tool only. `krizaka-no-direct-tanstack` is replaced by it.

## 0.7.0

### Minor Changes

- [#496](https://github.com/krizaka/krizaka-ui/pull/496) [`64ede61`](https://github.com/krizaka/krizaka-ui/commit/64ede61bac6321beda339f9a63820ba073a1162b) Thanks [@krizaka-agents](https://github.com/apps/krizaka-agents)! - Peer range `eslint: ^9 || ^10` (and `@eslint/js` likewise). The ESLint suite and the lint of the package pass under both ESLint 9.39 and 10.13 (krizaka-ui#141).

## 0.6.0

### Minor Changes

- [#488](https://github.com/krizaka/krizaka-ui/pull/488) [`c4a6ce1`](https://github.com/krizaka/krizaka-ui/commit/c4a6ce1091e1c7f64b943e3cf8681cf52c169195) Thanks [@krizaka-agents](https://github.com/apps/krizaka-agents)! - The URL is the state, made impossible to forget (Oussama, 2026-10-22: « changer les tabs doit changer les routes »).
  
  - New `@krizaka/ui/router`: `useRouteState(key, { values, default, history })` keeps a value in a search parameter, typed from an `as const` list (an unknown value reads as the default, the default is never written, other parameters are kept); `RouteStateProvider` takes your router's adapter once (the History API is the default); pure `readRouteValue` / `writeRouteValue`.
  - `routeKey` (+ `routeValues`) on `Tabs.Root`, `Chip.Group` (single) and `ChoiceGrid`: they bind to the URL, no `useState`. Local state stays for ephemeral UI only.
  - `@krizaka/config`: the rule `krizaka/route-state-selection` (in `krizakaStack()`, severity of the stack, only pages and route components) refuses a Tabs / Chip.Group / ChoiceGrid / SegmentedControl / ToggleGroup driven by local state without `routeKey`, unless the line carries `// @ephemeral: <reason>`; the ratchet counts it as `routeStateSelection` (only goes down).

## 0.5.0

### Minor Changes

- [#486](https://github.com/krizaka/krizaka-ui/pull/486) [`0b1d80d`](https://github.com/krizaka/krizaka-ui/commit/0b1d80dfe9fc742e902ce64916efda27f52e9505) Thanks [@krizaka-agents](https://github.com/apps/krizaka-agents)! - No more family switcher: krizaka.com is the only way back between the Krizaka sites (Oussama, 2026-10-22).
  
  - `NavBar.Family` is deprecated (removed in the next minor once no site uses it).
  - `SiteFooter` lists the family on the hub only: `family` now defaults to `current === "krizaka"`, so every other site's footer holds its own columns, the legal links and one quiet « A Krizaka project » line linking to www.krizaka.com. New `products` prop filters the hub's Products column (krizaka.com's focus products), replacing CSS that hid links by URL.
  - `@krizaka/config`: the `krizaka/no-family-switcher` rule (an error in `krizakaStack()`) refuses `NavBar.Family` so it does not come back.

## 0.4.2

### Patch Changes

- [#467](https://github.com/krizaka/krizaka-ui/pull/467) [`af54020`](https://github.com/krizaka/krizaka-ui/commit/af540209449168c5ff64e12b609909e94b23ba0a) Thanks [@krizaka-agents](https://github.com/apps/krizaka-agents)! - Vercel is retired: its platform variable names are no longer allowed by the env-name rule (a `VERCEL_` variable is refused like any vendor name).

## 0.4.1

### Patch Changes

- [#179](https://github.com/krizaka/krizaka-ui/pull/179) [`e3bcc51`](https://github.com/krizaka/krizaka-ui/commit/e3bcc51692773c3cea99ec6198cd0011f026a70e) Thanks [@oussamaABID](https://github.com/oussamaABID)! - The documentation moved to **https://ui.krizaka.com**, built from this repository (`apps/site`) at every change: the
  packages' `homepage` (what npm shows) and READMEs point there — `@krizaka/tokens` to /foundations/tokens, `@krizaka/icons`
  to /foundations/icons, `@krizaka/fonts` to /foundations/typography, the packages without UI to /packages/<name>.

## 0.4.0

### Minor Changes

- [#169](https://github.com/krizaka/krizaka-ui/pull/169) [`c08ae66`](https://github.com/krizaka/krizaka-ui/commit/c08ae666adba7bcf4bbda889266d79e5e40c3e22) Thanks [@oussamaABID](https://github.com/oussamaABID)! - Two named ESLint rules for the adoption: `krizaka/no-light-variant` (refuse Tailwind `light:` in products — tokens do the theming) and `krizaka/no-raw-palette` (refuse `bg-zinc-900`, `text-violet-400`… — use a role; `allow` families for isolated cases), registered on the `krizaka` plugin and shipped as warnings by `krizakaUiWarnings()` (`@krizaka/config/eslint/ui-warnings`). `krizaka-ratchet` already counts the same patterns (`light`, `palette`): a product adopts the warnings now and brings both counts to 0. `krizakaUi()` stays the strict set.

## 0.3.1

### Patch Changes

- [#143](https://github.com/krizaka/krizaka-ui/pull/143) [`d0e43fd`](https://github.com/krizaka/krizaka-ui/commit/d0e43fd7defaba8be14d61c3b84799fec817dad5) Thanks [@oussamaABID](https://github.com/oussamaABID)! - Package homepage points to the documentation on krizaka.com (the page the npm listing links to is the one that explains the package).

## 0.3.0

### Minor Changes

- [#129](https://github.com/krizaka/krizaka-ui/pull/129) [`86484f5`](https://github.com/krizaka/krizaka-ui/commit/86484f5bc240417536e4349a9a95d2c24a674b59) Thanks [@oussamaABID](https://github.com/oussamaABID)! - `krizaka/env-name`: environment variables are named by bounded context (krizaka/.github#46) — `<CONTEXT>_<THING>`, never after a product (the organisation's, the repository's own read from its package.json, or one a config names) nor a vendor (`BUNNY_`, `MAILGUN_`, `GOOGLE_`, `EXPO_`…: a vendor is a value, `MAIL_PROVIDER=mailgun`). It reads `process.env.X`, `process.env["X"]` and `import.meta.env.X`, sees through `NEXT_PUBLIC_` / `EXPO_PUBLIC_` / `VITE_`, lets the platforms' own names through (`GITHUB_TOKEN`, `VERCEL_URL`, `EAS_BUILD`…), and is on in `krizakaBase` and `krizakaNext`; `envNames({ products, vendors, allow })` (`@krizaka/config/eslint/env-names`) tunes it. `@krizaka/realtime`'s error and docs name `REALTIME_REDIS_URL`, `@krizaka/push`'s docs `PUSH_ACCESS_TOKEN`.

## 0.2.0

### Minor Changes

- [#109](https://github.com/krizaka/krizaka-ui/pull/109) [`406e62c`](https://github.com/krizaka/krizaka-ui/commit/406e62c102f913e2d121ff20f409d74ddd40dfda) Thanks [@oussamaABID](https://github.com/oussamaABID)! - The stack rules of ADR-001 (TanStack under `@krizaka/*` facades): `krizakaStack()` (`@krizaka/config/eslint/stack`)
  brings three warnings — `krizaka/no-fetch-in-client-effect` (a `fetch` / `krizakaFetch` in a `useEffect` of a
  `"use client"` file), `krizaka/no-direct-tanstack-import` (any `@tanstack/*` import outside a `@krizaka/*` package) and
  `krizaka/no-local-table-or-form` (a `<table>`, or a `<form>` of more than one field). `krizaka-ratchet` counts the same
  patterns (`fetchInClientEffect`, `directTanstackImport`, `localTableOrForm`) and the imports of the dependencies listed
  under `retire` (`retiredImport`); a `lint-ratchet.json` without them still checks, and `--update` records them. New
  `@krizaka/config/dependency-cruiser`: the shared boundary (`krizaka-no-direct-tanstack`) an app `extends`. Every
  `krizaka/*` rule now lives in one plugin object (`@krizaka/config/eslint/plugin`), so the configs compose.

## 0.1.0

### Minor Changes

- [#7](https://github.com/krizaka/krizaka-ui/pull/7) [`8446ac9`](https://github.com/krizaka/krizaka-ui/commit/8446ac93ec8e348b8130fa513a3cf0542fd723f0) Thanks [@oussamaABID](https://github.com/oussamaABID)! - Initial release: the shared configuration of every Krizaka JavaScript repository — ESLint flat configs (`krizakaBase`,
  `krizakaNext`, the four UI rules `krizakaUi(options?)` with a palette allowlist, `noLocaleTernary`), tsconfig bases
  (`base`, `react-library`, `next`, `react-native`), Prettier, EditorConfig, and `krizaka-ratchet`, the counter that fails
  when the UI debt goes up (`--init`, `--update`, `--json`).
