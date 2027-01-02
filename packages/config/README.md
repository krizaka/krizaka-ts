# @krizaka/config

**The shared configuration of every Krizaka JavaScript repository.** ESLint flat configs (base, Next.js, the four UI
rules, the three stack rules, no locale ternary), the dependency-cruiser boundary, tsconfig bases, Prettier,
EditorConfig — and `krizaka-ratchet`, the counter that keeps the UI and stack debts from coming back.

[![npm](https://img.shields.io/npm/v/@krizaka/config?color=3b82f6&label=npm)](https://www.npmjs.com/package/@krizaka/config)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](https://github.com/krizaka/krizaka-ts/blob/main/LICENSE)

## Adopt it in three lines

```bash
npm install -D @krizaka/config eslint typescript     # + eslint-config-next for a Next.js app, prettier if you format
```

```js
// eslint.config.mjs — a Next.js app (a library: `krizakaBase` from "@krizaka/config/eslint")
import { krizakaNext } from "@krizaka/config/eslint/next";
import { krizakaUi } from "@krizaka/config/eslint/krizaka-ui";
import { noLocaleTernary } from "@krizaka/config/eslint/no-locale-ternary";
import { krizakaStack } from "@krizaka/config/eslint/stack";

export default [...krizakaNext, ...krizakaUi(), ...krizakaStack(), ...noLocaleTernary()];
```

```js
// .dependency-cruiser.cjs — « Krizaka first », cycles, unresolvable imports, dev dependencies, plus the app's own rules
module.exports = { extends: "@krizaka/config/dependency-cruiser", forbidden: [] };
```

```jsonc
// tsconfig.json — base · react-library · next · react-native
{ "extends": "@krizaka/config/tsconfig/next.json", "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx"] }
```

Prettier: `export { default } from "@krizaka/config/prettier";` in `prettier.config.js` (120 columns, double quotes,
trailing commas), with the scripts `"format": "prettier --write \"**/*.{ts,tsx,js,jsx,mjs,cjs,json,css}\""` and
`"format:check"` (the same with `--check`) and a `.prettierignore` for generated files, lockfiles and vendored code. The
`krizaka-edit-check` hook formats the edited file when the repository has Prettier and this config. EditorConfig: `cp node_modules/@krizaka/config/.editorconfig .`.

`eslint` ^9 and `typescript` ^5 or ^6 are peer dependencies; `eslint-config-next` (Next.js apps) and `prettier` are optional
peers. The plugins (`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-simple-import-sort`) come with
the package.

## What is inside

| Export                                                                            | What it gives                                                                                                                                                                                                                                                                                                                                                     |
| :-------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@krizaka/config/eslint`                                                          | `krizakaBase`: `@eslint/js` + `typescript-eslint` recommended, React hooks, import ordering (a warning, autofixable), ignores of generated output, `_`-prefixed unused arguments allowed.                                                                                                                                                                         |
| `@krizaka/config/eslint/next`                                                     | `krizakaNext`: `eslint-config-next` (core web vitals + TypeScript, which already carry typescript-eslint, React hooks and import) + the same basics.                                                                                                                                                                                                              |
| `@krizaka/config/eslint/krizaka-ui`                                               | `krizakaUi(options?)`: the four UI rules below. Also `krizakaUiRules` and `krizakaUiRestrictedSyntax(options?)`.                                                                                                                                                                                                                                                  |
| `@krizaka/config/eslint/no-locale-ternary`                                        | `noLocaleTernary(options?)`: `krizaka/no-locale-ternary` — no `locale === "fr" ? … : …` outside routing code.                                                                                                                                                                                                                                                     |
| `@krizaka/config/eslint/ui-warnings`                                              | `krizakaUiWarnings(options?)`: the same two debts as named plugin rules, as warnings — `krizaka/no-light-variant` (no `light:`: tokens do the theming) and `krizaka/no-raw-palette` (no `bg-zinc-900`, `text-violet-400`: a role; `allow` families). `krizaka-ratchet` counts them (`light`, `palette`), so a product adopts them now and brings the counts to 0. |
| `@krizaka/config/eslint/stack`                                                    | `krizakaStack(options?)`: the three stack rules below (warnings). Also `STACK_RULES`.                                                                                                                                                                                                                                                                             |
| `@krizaka/config/eslint/plugin`                                                   | `krizakaPlugin`: the `krizaka` plugin carrying every rule, for a hand-written config.                                                                                                                                                                                                                                                                             |
| `@krizaka/config/dependency-cruiser`                                              | The shared dependency-cruiser config, generated from the covered-domains map: one `krizaka-first-<domain>` rule per domain (dates, i18n, query, icons, ui), `no-circular`, `not-to-unresolvable`, `not-to-dev-dep`. `.withOptions({ exemptFrom })` for a monorepo whose own packages are the facades, `.withOptions({ layers })` for the layers, see below.       |
| `@krizaka/config/covered-domains` · `/covered-domains.json`                       | The covered-domains map (one data file) and its helpers: the message, the patterns, the Markdown table of « Use Krizaka first ».                                                                                                                                                                                                                                  |
| `krizaka-known-violations` (bin) · `@krizaka/config/known-violations`             | The known violations of dependency-cruiser, which only shrink, see below.                                                                                                                                                                                                                                                                                         |
| `krizaka-server-client-boundary` (bin) · `@krizaka/config/server-client-boundary` | Fails when a server-rendered module imports a function from a `"use client"` `@krizaka/*` module (React #441), see below.                                                                                                                                                                                                                                         |
| `@krizaka/config/tsconfig/*.json`                                                 | `base` (strict, ES2022, bundler resolution), `react-library` (+ DOM, `react-jsx`), `next` (+ the Next plugin, `noEmit`, `incremental`), `react-native` (`jsx: react-native`, `customConditions`; with Expo: `"extends": ["expo/tsconfig.base", "@krizaka/config/tsconfig/react-native.json"]`).                                                                   |
| `@krizaka/config/prettier` · `.editorconfig`                                      | The formatting.                                                                                                                                                                                                                                                                                                                                                   |
| `krizaka-ratchet` (bin)                                                           | The debt counter, see below.                                                                                                                                                                                                                                                                                                                                      |

### The four UI rules

On every string literal inside a `className` (in `cn(…)`, a ternary…), with no plugin — `no-restricted-syntax`
selectors:

1. **No raw palette colour** — `bg-zinc-900`, `text-violet-400/80`: use a role of
   [`@krizaka/tailwind`](../tailwind) (`bg-surface-1`, `text-fg-secondary`, `border-border-default`, `text-accent`,
   `text-danger`).
2. **No `light:`** — a theme is a set of tokens; a dark island takes `.theme-dark` on its ancestor.
3. **No arbitrary `[var(--…)]` utility** — the variable has a utility in `@krizaka/tailwind`.
4. **No template literal in `className`** — `cn(…)` merges the classes and lets the override win.

```js
krizakaUi({
  allow: ["emerald"], // palette families tolerated for documented, isolated cases
  files: ["**/*.{jsx,tsx}"], // default
  ignores: ["app/og/**"], // e.g. generated OG images
  severity: "error", // "warn" while the ratchet brings the debt down
});
```

Flat config replaces a rule's options instead of concatenating them: a repository that already sets
`no-restricted-syntax` merges both lists with `krizakaUiRestrictedSyntax()`. `no-locale-ternary` is a plugin rule for
that reason — it composes with anything.

### The effect rules (react-effects)

[`useEffect` is for the outside world](https://github.com/krizaka/.github/blob/main/docs/standards/react-effects.md).
Two rules of `krizakaStack()`, **errors by default** (`effects: "error"`); a repository with debt
passes `effects: "warn"` while `krizaka-ratchet` (`asyncInEffect`, `derivedStateInEffect`) brings the count to 0. They
read any file (a Vite/Tauri app has no `"use client"`).

1. **`krizaka/no-async-in-effect`** — an effect that awaits, calls `.then(`, `fetch(`, `invoke(`, `api.*` or `*Client.*`:
   read with `useQuery`, write with `useMutation` (`@krizaka/query`), keyed by the selection. A subscribe-and-cleanup
   effect (`listen(`, `addEventListener(`, `subscribe(`, `WebSocket`… plus a `return`) is never reported.
2. **`krizaka/no-derived-state-in-effect`** — an effect whose only statements are `setX(…)` calls: compute the value
   during render, or reset the component with a `key`.

### Cognitive complexity (Sonar S3776)

On 2026-10-27 every failed quality gate came from Sonar's S3776 (krizaka/.github#319), and only Sonar checked it.
`krizakaStack()` now carries **`sonarjs/cognitive-complexity` at 15** (`eslint-plugin-sonarjs`; the threshold is never
raised, the rule never disabled): split the function (early returns, extracted helpers, a lookup table instead of a
chain of `if`). **Error by default** (`complexity: "error"`); a repository with debt passes `complexity: "warn"` while
`krizaka-ratchet` (`cognitiveComplexity`) freezes the count of functions over 15 at `--update` time and fails any
increase. Test files (`*.test.*`, `*.spec.*`, `__tests__/`) are not counted, as Sonar does not scan them.

### The Sonar layer (ADR-013)

`krizakaStack()` also enables the whole **`eslint-plugin-sonarjs` recommended set** (SonarCloud's JS/TS engine,
krizaka/.github#333), so Sonar's findings fail at lint time, before push. `sonar: "error"` by default; a repository with
debt passes `sonar: "warn"` while `krizaka-ratchet` freezes each rule's count (a `sonar` total and one `sonarjs/<rule>`
counter per rule with a violation) and fails any increase, or the first violation of a rule that had none. Test files are
not part of the layer (Sonar does not scan them). Rules that need type information (S2871 `no-alphabetical-sort`,
`deprecation`, `different-types-comparison`…) fire only when the lint runs with `projectService`.

Turned off, each for a stated reason (`SONAR_OFF` in `@krizaka/config/eslint/sonar`): `no-fallthrough`, `no-labels`,
`no-empty-character-class`, `no-invalid-regexp`, `no-control-regex`, `no-regex-spaces`, `no-misleading-character-class`,
`no-delete-var`, `no-useless-catch`, `generator-without-yield`, `updated-const-var` (ESLint core already enforces them),
`no-unused-vars`, `unused-import` (`@typescript-eslint/no-unused-vars`, tsc), `no-extra-arguments` (tsc),
`link-with-target-blank` (`react/jsx-no-target-blank`). `cognitive-complexity` keeps its own threshold and counter (above).
A rule is never switched off because it is noisy: fix the code or let the ratchet hold the count.

### The three stack rules

From ADR-001 — the TanStack engines run headless, behind
`@krizaka/*` facades; a product never imports them. Warnings: `krizaka-ratchet` counts the same patterns, so an app
adopts them before it is clean and brings each count to 0 by the end of its adoption.

1. **`krizaka/no-fetch-in-client-effect`** — a `fetch` / `krizakaFetch` inside a `useEffect` (or `useLayoutEffect`)
   of a `"use client"` file: render the first screen in a Server Component, read the rest with `@krizaka/query`.
2. **`krizaka/no-local-table-or-form`** — a `<table>`, or a `<form>` of more than one field (native fields and the field
   primitives of `@krizaka/ui`; a hidden or submit `<input>` is not a field): use `DataTable` and `createKrizakaForm`.
   A search box or a one-field newsletter stays a plain form.

```js
krizakaStack({
  files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"], // default
  ignores: ["packages/**"], // e.g. the facades of a monorepo
  severity: "warn", // default; "error" once the app's counts are at 0
  maxFormFields: 1, // default
});
```

### « Krizaka first » — the refused imports (dependency-cruiser)

Part of the stack ADR and of krizaka-ui#609, in **one tool**: dependency-cruiser carries every refused import (an import
is an edge: it catches re-exports and dynamic imports, and the same file holds the layers); ESLint keeps the framework
rules above. The ESLint rule `krizaka/no-direct-tanstack-import` is retired: `@tanstack/*` is `krizaka-first-query`.

The **covered-domains map** is `covered-domains.json`, the single source. Each domain names its Krizaka home and what is
refused in an app; the preset generates `krizaka-first-<domain>` from it, and the page « Use Krizaka first » of
ui.krizaka.com is laid out from it (`coveredDomainsMarkdown()`).

| Domain                                             | Krizaka home                                                                                                                       | Refused in an app                                                                                                              | Rule                       |
| :------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :------------------------- |
| Dates, times, local days                           | `@krizaka/intl` (formatting, `localDay`), `@krizaka/time` (arithmetic; a facade created on the first real need, krizaka-ts#76)     | `date-fns*`, `@date-fns/*`, `dayjs`, `luxon`, `moment`, `moment-timezone`                                                      | `krizaka-first-dates`      |
| Words, languages                                   | `@krizaka/i18n`                                                                                                                    | `i18next*`, `react-i18next`, `next-intl`, `next-i18next`, `react-intl`, `@formatjs/*`, `@lingui/*`, `i18n-js`, `typesafe-i18n` | `krizaka-first-i18n`       |
| Data fetching, cache, tables, forms, virtual lists | `@krizaka/query`, `@krizaka/ui`, `@krizaka/pacer`                                                                                  | `@tanstack/*`                                                                                                                  | `krizaka-first-query`      |
| Icons                                              | `@krizaka/icons`                                                                                                                   | `lucide-react`, `react-icons`, `@heroicons/*`                                                                                  | `krizaka-first-icons`      |
| Interface primitives                               | `@krizaka/ui`                                                                                                                      | `@radix-ui/*`, `radix-ui`                                                                                                      | `krizaka-first-ui`         |
| Browser audits of a page                           | `@krizaka/page-audit` (journeys, settle and visual checks over the browser)                                                        | `playwright-core`                                                                                                              | `krizaka-first-page-audit` |
| Object storage and OAuth clients                   | `@krizaka/storage` (`opendalStore` over every cloud, `startConnection` / `finishConnection` for the OAuth authorization code flow) | `arctic`, `opendal`                                                                                                            | `krizaka-first-storage`    |

The map has two parts. The five domains above are typed in `covered-domains.json`. The **facade domains** are declared next
to the package that wraps the library — `"krizaka": { "facade": { "wraps": ["opendal"], "use": "…" } }` in its package.json
(krizaka-internal#3582) — and generated into `facades.json` (`pnpm run gen:package-exports` in this package; a test fails
when the committed file is behind). Both feed the same `krizaka-first-<domain>` rules, so a new facade is one declaration
in the package, never a line here.

An entry is a package (`dayjs`, and its subpaths), a prefix (`date-fns*`) or a scope (`@tanstack/*`). It matches the
resolved file and the module as written when it cannot be resolved (a package the app does not declare), never a local
folder of the same name. **A Krizaka package is exempt: it is the facade.** In an app that is the packages in
`node_modules`; in a monorepo that holds its own Krizaka packages, say where they live:

```js
// .dependency-cruiser.cjs of a monorepo (krizaka-ui, krizaka-ts)
module.exports = require("@krizaka/config/dependency-cruiser").withOptions({ exemptFrom: ["(^|/)packages/"] });
```

Every message names the home and ends « Missing function? add it to the package first. » — a missing function is added
to the Krizaka package, never worked around with the library. Run it with `depcruise --output-type err-long <folders>`
to read the message (`err` prints the rule name only). Beside the domains, the preset owes every repository
`no-circular`, `not-to-unresolvable` (declare the dependency, or fix the path; set `options.tsConfig` for path aliases)
and `not-to-dev-dep` (tests, stories, scripts and tool configs may import devDependencies; a package that is also a `peerDependency` is installed by the consumer, so production code may import it). Run `depcruise` from the
workspace that owns the `package.json`.

#### The layers

The standard ([architecture.md](https://github.com/krizaka/.github/blob/main/docs/standards/architecture.md), « The layers inside a
repository ») says what a file may import. The preset holds it as soon as a repository says where its layers are; without `layers`,
nothing changes.

```js
// .dependency-cruiser.cjs
module.exports = require("@krizaka/config/dependency-cruiser").withOptions({
  layers: {
    persistence: ["^lib/.+/store[.]ts$"], // your own places: patterns of paths from the folder you run it in
    adapters: { empty: "no messaging and no outside service yet" }, // a layer with no file says why
    client: ["^components/client/"], // only what is sent to the browser, never a folder that mixes both
  }, // domain, application, ports and entry: the usual names
});
// or, for a repository without layers: withOptions({ layers: { none: "a library of pure functions" } })
```

| Layer         | Usual place                                                                                                                          | Rule                                                                  | Never imports                                                                            |
| :------------ | :----------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| `domain`      | `domain`, `rules`                                                                                                                    | `layer-domain-is-pure`                                                | a framework (`@krizaka/ui` too), a database, an HTTP client, the environment, an adapter |
| `application` | `application`, `service(s)`                                                                                                          | `layer-application-uses-ports`                                        | an adapter, a database, a web type                                                       |
| `ports`       | `port(s)`                                                                                                                            | `layer-ports-know-no-adapter`                                         | an adapter                                                                               |
| `persistence` | `persistence`, `store(s)`, `repository`, `repositories`, `db`                                                                        | `layer-persistence-knows-no-route`, `layer-adapter-inside-is-private` | a route, the inside of an adapter                                                        |
| `adapters`    | `adapter(s)`, `messaging`                                                                                                            | `layer-adapter-knows-no-route`, `layer-adapter-inside-is-private`     | a route, the inside of another adapter or of the persistence                             |
| `entry`       | in `app/`: `page`, `layout`, `route`, `template`, `default`, `actions`; `middleware`, `proxy`; `route(s)`, `controller(s)`, `job(s)` | `layer-entry-calls-the-application`                                   | SQL, a persistence adapter                                                               |
| `client`      | none: declare it                                                                                                                     | `layer-client-imports-no-server`                                      | a database, `server-only`, the environment, the persistence (an `import type` is fine)   |
| `features`    | none: declare the folder that holds them (`^src/features`)                                                                           | `layer-feature-inside-is-private`                                     | the inside of another feature                                                            |

- A usual name is a folder (`rules/`), a file (`rules.ts`) or the end of a file's name (`price-rules.ts`). It never takes a `.tsx`,
  which draws, nor an entry of Next.js: `app/services/page.tsx` is a page. Declare the place when yours has another name.
- A file is an adapter before it is a service: `services/user-repository.ts` is persistence. In a folder of the domain or of the ports
  it stays there: `ports/invoice-store.ts` is a port. A lone `routes.ts` is a table of addresses, no entry.
- The inside of an adapter is `adapters/<name>/…`, its `index` apart. The persistence is one adapter: its own folders may know each
  other. An entry may call another adapter, never the persistence.
- **A place that matches no file fails** in `krizaka-known-violations`, which names the layer's rule and the place. `{ empty: "why" }` lets
  it be empty; `{ path: [...], empty: "why" }` keeps watch on something deleted. `depcruise` alone says nothing of it.
- Saying nothing at all still passes here: the conformance matrix will ask each repository for its layers (krizaka-internal#8200).
- Today's breaches are recorded as below. Nothing has to be repaired, moved or renamed to adopt the layers.
- It reads imports: `process.env` and the global `fetch` are not imports. The ast-grep rules `no-env-in-domain` and
  `no-db-in-service-or-rules` stay, for a repository that has not declared its layers.
- dependency-cruiser refuses a rule whose patterns hold more than 25 repetitions, or nested ones: keep the places short.

#### Known violations (they only shrink)

An app that adopts the rules late records what it already breaks, and the debt only goes down:

```bash
krizaka-known-violations init src app         # once, in the adoption pull request: writes .dependency-cruiser-known-violations.json
depcruise src app --config .dependency-cruiser.cjs --ignore-known .dependency-cruiser-known-violations.json   # lint: new violations fail
krizaka-known-violations check src app        # lint: also fails on a recorded violation that is fixed ("lock the gain")
krizaka-known-violations update src app       # removes the fixed ones; NEVER adds one, and fails while a new one exists
```

The file is the format of `depcruise-baseline`, so `--ignore-known` reads it. `init` refuses to overwrite it; there is
no command that records a new violation. It replaces the `directTanstackImport` counter of `krizaka-ratchet`, which
stays only for repositories that have not moved yet.

`noLocaleTernary({ files, routing })`: `routing` lists the files allowed to compare locales (default: `proxy.ts`,
`middleware.ts`, `i18n.ts`, `seo.ts`, `app/[locale]/layout.tsx`, `I18nProvider.tsx`).

### Server/client boundary (`krizaka-server-client-boundary`)

A Next.js server module that calls a function exported by a `"use client"` module (`readFilterParams()` of
`@krizaka/ui/filter-bar`) crashes the page with React error #441. Unit tests ignore the directive and `next build` does not
see it. Every Next.js App Router app runs the guard in its lint:

```sh
krizaka-server-client-boundary                 # from the app's folder: reads app/ or src/app/ and the "@/*" alias of tsconfig.json
krizaka-server-client-boundary --root apps/web --app app --scope @krizaka
```

It walks the pages, layouts and routes, then every local module they import, and stops at a `"use client"` file. A lowercase
value import (a function, a hook, a constant) from a client module of the scope is an offence; components and `import type`
are fine. Render a component, or move the function to a plain module. `checkBoundary()` is also exported for a test.

### Environment variable names (`krizaka/env-name`)

Environment variables are named by bounded context (krizaka/.github#46): `<CONTEXT>_<THING>` with CONTEXT one of
`APP_` `DATABASE_` `AUTH_` `MEDIA_` `MAIL_` `PUSH_` `PAYMENTS_` `REALTIME_` `ABUSE_` `OBSERVABILITY_` `AI_` `OPERATOR_`.
The rule — on in `krizakaBase` and `krizakaNext` — refuses a name read through `process.env.X`, `process.env["X"]` or
`import.meta.env.X` that starts (after `NEXT_PUBLIC_`, `EXPO_PUBLIC_` or `VITE_`) with:

- a **product**: the organisation's name, the repository's own (the first word of its package.json name,
  `acme-monorepo` → `ACME_`), or one you name — a deployment already says which product it is;
- a **vendor** (`BUNNY_`, `MAILGUN_`, `RESEND_`, `STRIPE_`, `GOOGLE_`, `EXPO_`, `REDIS_`…): the vendor is a
  value (`MEDIA_STORAGE_PROVIDER=bunny`, `MAIL_PROVIDER=mailgun`) and its settings sit under the context
  (`MEDIA_STORAGE_API_KEY`, `MAIL_API_KEY`).

The platforms' own names (`GITHUB_TOKEN`, `EAS_BUILD`, …) pass. Tune it with
`envNames({ products, vendors, allow })` from `@krizaka/config/eslint/env-names`; `envNamePrefixProblem(name)` gives
the same verdict to a script (a `.env.example` or deployment spec check).

## The ratchet

A repository with debt cannot turn the rules on in one pull request. The ratchet lets it adopt them now: it counts
the four UI debts and the four stack debts, records the counts in `lint-ratchet.json` at the root, and **fails when a
count goes up**. Every migration pull request lowers them; when a count reaches zero, the matching rule becomes a
strict `error`.

```bash
npx krizaka-ratchet --init      # once: creates lint-ratchet.json with today's counts — commit it
npx krizaka-ratchet             # locally: compares (exit 1 when a count went up)
npx krizaka-ratchet --update    # after a migration: lowers the recorded counts (never raises them), records new counters — commit it
npx krizaka-ratchet --json      # in CI: the same check, machine-readable
```

| Counter                   | Pattern (same regex as the ESLint rule)                                                                                                                                                                                                                                      |
| :------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `palette`                 | `\b(bg\|text\|border\|from\|via\|to\|ring\|shadow\|fill\|stroke)-(zinc\|slate\|…\|indigo)-[0-9]`                                                                                                                                                                             |
| `light`                   | `\blight:`                                                                                                                                                                                                                                                                   |
| `arbitraryVar`            | `\[var\(--`                                                                                                                                                                                                                                                                  |
| `classNameTemplate`       | `` className=\{\s*` ``                                                                                                                                                                                                                                                       |
| `fetchInClientEffect`     | in a file opening with `"use client"`: `fetch(` / `krizakaFetch(` between the parentheses of a `useEffect(` / `useLayoutEffect(`                                                                                                                                             |
| `asyncInEffect`           | an effect (`useEffect(` / `useLayoutEffect(`, any file) whose callback awaits or calls `.then(`, `fetch(`, `invoke(`, `api.*`, `*Client.*`, and is not a subscribe-and-cleanup                                                                                               |
| `derivedStateInEffect`    | an effect whose only statements are `setX(…)` calls (optionally under `if`)                                                                                                                                                                                                  |
| `directTanstackImport`    | `from` / `import` / `import(` / `require(` of `"@tanstack/…"`                                                                                                                                                                                                                |
| `localTableOrForm`        | `<table`, and `<form` … `</form>` holding more fields than `maxFormFields` (default 1)                                                                                                                                                                                       |
| `retiredImport`           | an import of a dependency listed in `retire` (e.g. `["framer-motion"]`): the way out of a dependency                                                                                                                                                                         |
| `cognitiveComplexity`     | functions whose `sonarjs/cognitive-complexity` is above 15 (Sonar S3776), counted by running the rule on each source file of `stackGlobs`, tests excluded; the KPI of the cognitive debt, it only goes down                                                                  |
| `sonar`, `sonarjs/<rule>` | violations of the Sonar layer (the `eslint-plugin-sonarjs` recommended set, minus `SONAR_OFF` and cognitive complexity), tests excluded: a total, and one counter per rule with a violation (an absent rule is 0); the KPI of the Sonar-at-lint debt, it only goes down      |
| `routeStateSelection`     | a Tabs / chip group / choice grid / segmented switch (incl. `RadioGroup.Root variant="segmented"`) / toggle group of a view driven by local state (`value`, `defaultValue`, `onValueChange`) without `routeKey`, and without `// @ephemeral: <reason>`: the URL is the state |

The UI counters scan `app/**/*.tsx`, `components/**/*.tsx` and `src/**/*.tsx` by default (`node_modules`, `dist`,
`.next` never), or the globs given on the command line; the stack counters scan every source file (`js`, `jsx`, `mjs`,
`ts`, `tsx`, `mts`) of `app`, `components`, `src`, `lib`, `hooks` and `features` (`stackGlobs`). `--init` stores both
in the file so that every later run counts the same set. A file written before the stack counters still checks; the
next `--update` records them at their current value.
The counts apply the regex to the whole source text — a class held in a constant or a `cn()` argument counts too —
so the ratchet is never looser than the rule. Exit codes: `0` ok, `1` a count went up, `2` usage or file error.

```jsonc
// lint-ratchet.json
{
  "globs": ["app/**/*.tsx", "components/**/*.tsx", "src/**/*.tsx"],
  "stackGlobs": ["app/**/*.{js,jsx,mjs,ts,tsx,mts}", "…"],
  "allow": [], // optional: same families as krizakaUi({ allow })
  "retire": ["framer-motion"], // optional: dependencies on their way out
  "maxFormFields": 1, // optional: same option as krizakaStack({ maxFormFields })
  "counters": {
    "palette": 2400,
    "light": 1151,
    "arbitraryVar": 0,
    "classNameTemplate": 128,
    "fetchInClientEffect": 41,
    "directTanstackImport": 3,
    "localTableOrForm": 38,
    "retiredImport": 4,
  },
}
```

The CI step, after the install:

```yaml
- run: npx krizaka-ratchet --json
```

## The git hook chain (`krizaka-hooks`)

ONE chain of git hooks for every Krizaka repository, delivered by this public package (ADR-026): no `.githooks/`, husky or `.pre-commit-config.yaml` of its own. CI stays the last word; a hook only saves a round trip.

```jsonc
// package.json — adopt it in one line: the prepare script (add `|| true` so an install never fails on it)
{ "scripts": { "prepare": "krizaka-hooks install || true" } }
// a repository without npm: npx -y -p @krizaka/config krizaka-hooks install
```

`krizaka-hooks install` writes three shims in `<git common dir>/krizaka-hooks/` and sets `core.hooksPath` to them. It is idempotent (a second run prints nothing and changes nothing), skips outside a git repository and in CI, and never exits non-zero. A clone without the package or without node still commits and pushes: the shim says it skipped.

| Hook       | Step       | What it does                                                                                                                                                                                                                 |
| ---------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pre-commit | `secrets`  | `gitleaks git --staged --redact` with the repository's `.gitleaks.toml`, else the org rules of krizaka/.github. gitleaks missing: a notice, the commit goes.                                                                 |
| commit-msg | `trailers` | every `Co-authored-by` must be on the org's public allow-list (`scripts/commit-identities.json` of krizaka/.github, cached one day in `~/.cache/krizaka/hooks`). List unreachable and not cached: a notice, the commit goes. |
| pre-push   | your steps | the declared steps below; without a declaration, the repository's `precheck` npm script if it has one.                                                                                                                       |

**The declaration** is data, a `krizaka.hooks` field of `package.json` (the catalogue reads it as is). Each hook takes a list of `{ "name", "run" }`; the built-in steps of pre-commit and commit-msg always run first, a declared pre-push list replaces the `precheck` default:

```json
{
  "krizaka": {
    "hooks": {
      "pre-push": [{ "name": "check", "run": "pnpm run check" }],
      "pre-commit": [{ "name": "format", "run": "pnpm exec prettier --check ." }]
    }
  }
}
```

Steps run in order and stop at the first failure with one line, ``krizaka-hooks: pre-push · check: `pnpm run check` failed (exit 1)…``, and exit code 1. A malformed declaration is refused with its path (`krizaka.hooks.pre-push[0]: "run" is required`).

**Machine extensions.** Executables in `~/.config/krizaka/hooks.d/<hook>/` run after the steps, in name order, with git's arguments and, for pre-push, the refs on standard input. The first failure stops the hook with that executable's exit code. This is where krizaka-agents puts its own steps.

Tests: `test/hooks-*.test.ts` (a real git repository per test: a refused and a passing commit, push and extension).

## The export guard on a running site (`--origin`)

`krizaka-export-guard` holds a product's public face: no sign-in link, no dev host, no retired code name, no e-mail outside `/privacy`, no amount outside the allowed list, no « Bientôt » on an offer, one licence, the status of `@krizaka/org`. It reads a static export (`krizaka-export-guard out --product <id>`) or a site that runs, with the same rules:

```bash
npx krizaka-export-guard --origin https://www.example.com --routes public-routes.json --product <id>
npx krizaka-export-guard --origin http://localhost:3000 --route /fr --route /fr/pricing --product <id>
```

- The origin is this machine (`http://localhost:<port>`) or a site of the `@krizaka/org` catalogue, which must then be installed; any other host is refused.
- `--routes` is a JSON list of paths (`["/fr", "/en"]`) in a file of the working directory; `--route` adds one; each is asked once. A path is plain: no query, no `..`.
- A route that answers anything but 200, a redirect included, or a 200 without an HTML page, or that does not answer within 30 seconds is a finding (`unreachable`): list the route the redirect leads to.
- No route is a refused run (exit 2), never a green one.

## Demo data in the export guard (`data-demo`)

`krizaka-export-guard` refuses any amount that is not in the policy's allowed list. A page that shows sample data (a demo invoice with its taxes) marks it: put the `data-demo` attribute on the element that holds the sample, and render a visible « Exemple » / « Example » label inside it (as the text of an element, not an attribute or a class). The guard then skips the amounts inside that subtree only (krizaka-internal#4678).

```html
<section data-demo>
  <p>Exemple</p>
  <p>Total : 1 120,00 $</p>
</section>
```

- Use it for sample data only, never for an offer price: the same amount outside the subtree still fails.
- A `data-demo` subtree without the visible label is itself a finding (`demo-label`) and its amounts still fail, so the marker cannot hide a price.
- In React, `data-demo` is a prop of the element; the guard reads it in the HTML and in the flight payloads (`.txt` files and inline scripts), as the `"data-demo"` prop. Only the text of the label counts, a `className="example"` does not.
- The check is structural: it cannot tell that CSS hides the label, so keep it visible.

## The workspace guard (`krizaka-workspace-guard`)

In a pnpm workspace, a dependency that names another package of the same workspace is written `workspace:`, never a registry range: a range goes stale once the dependency is versioned (`^0.1.0` against 0.4.0), `changeset version` fails and no Version Packages pull request is opened. Run `npx --yes -p @krizaka/config krizaka-workspace-guard` from the repository root (it reads `pnpm-workspace.yaml`); it exits 1 and lists each offending dependency. Peer ranges are a published contract and stay. Rule `workspace-guard` of the org registry (krizaka/.github#388).

It also holds **one version per repository** (krizaka-internal#8352). In a workspace that publishes two packages or more with Changesets, it refuses:

- a public package that the `fixed` group of `.changeset/config.json` does not hold, or that `ignore` names;
- a second `fixed` group;
- two versions in the group when no changeset waits: the next release aligns them, so one that waits is enough.

Write the group as a pattern, `"fixed": [["@krizaka/*"]]`: a new package is then in it from its first day.

## The steps of a release (`krizaka-family`)

For a repository that releases its packages together. `pnpm -r publish` does the publishing: in the order of the dependencies, one package at a time, without those npm has, and it stops at the first refusal. The command does what comes around it, in the Release workflow:

| Command                                             | What it does                                                                                                                                                           |
| :-------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `krizaka-family waiting [--all]`                    | What is still to release: `{"<name>":"<version>"}` for the whole family when a version has no tag `<package>@<version>`, else nothing. Also the step output `packages` |
| `krizaka-family on-npm <json> [--published <file>]` | Waits until npm serves every version (20 minutes at most). With pnpm's report, fails when a published package is not in the list                                       |
| `krizaka-family left <json>`                        | After a publish that stopped: what is on npm, what remains, how to go on                                                                                               |
| `krizaka-family release <json>`                     | The one GitHub release `v<version>` of the family, none while its packages carry several versions (`GH_TOKEN`)                                                         |

Push the tags last (`changeset git-tag`, then `git push origin --tags`): a missing tag means that the release is not finished, so a run started again, or the next push, finishes it. krizaka-ts's `release.yml` is the example.

## The env schema against the deploy spec (`@krizaka/config/env-spec`)

Every key an app reads is declared in its DigitalOcean App spec, or justified as left out. `checkEnvSpec` is pure (schema keys, the spec's `envs` per component, a `notDeclared` map key → reason); `readAppSpecEnvs(file)` reads a spec file (YAML, block or flow style) into those `envs`, with no network.

```ts
import { checkEnvSpec, readAppSpecEnvs } from "@krizaka/config/env-spec";

const envs = readAppSpecEnvs(join(__dirname, "../../../deploy/digitalocean/app.yaml"));
const { problems } = checkEnvSpec({
  schemaKeys: Object.keys(envSchema.shape),
  envs,
  components: ["web"], // the components that count; default: all
  notDeclared: { MAIL_FROM: "mail is off on dev: declared the day it is turned on" },
});
expect(problems).toEqual([]);
```

It reports `missing` (read, neither declared nor justified), `stale` (justified but gone from the schema, or declared after all), `undeclaredWithoutReason`, and `plainSecrets` (a `type: SECRET` whose value is not the `__KEY__` placeholder). Tests: `test/env-spec.test.ts`.

## The library catalogue (`@krizaka/config/catalog`, krizaka-internal#3947)

Every Krizaka library ships a catalogue of what it exports inside its published artifact (`catalog.json` of an npm
package, `META-INF/krizaka-catalog.json` of a jar, the crate's docs): one entry per exported item with its import, its
signature or props, at least one example, its rules (do / don't) and its status. The `krizaka-docs` MCP reads them for the
coding agents. `catalog/schema.json` is the JSON Schema (`krizaka-catalog/v1`); `catalogProblems(catalog)` returns the
problems of a document (empty when valid), with no dependency: it reads the schema itself and throws on a keyword it does
not know, so a rule is never ignored.

```js
import { catalogProblems } from "@krizaka/config/catalog";

const problems = catalogProblems(JSON.parse(readFileSync("catalog.json", "utf8")));
if (problems.length > 0) throw new Error(problems.join("\n"));
```

## License

[Apache-2.0](https://github.com/krizaka/krizaka-ts/blob/main/LICENSE)

## Code rules (krizaka/.github#422)

Readable shapes, enforced by lint and frozen by the ratchet. `krizakaStack` carries them (option `codeRules`: `"error"` by default, `"warn"` for a repository with debt, `"off"`), or alone: `import { krizakaCodeRules } from "@krizaka/config/eslint/code-rules"`.

- **`curly: all`**: `if`, `for`, `while`, `else` always take `{}` (`eslint --fix` adds them).
- **`max-depth: 2`** and **`max-nested-callbacks: 3`**: above that, extract a named function, or write a `flatMap` / `filter` / `map` pipeline that returns the result.
- **`no-console` in runtime code** (`app`, `src`, `lib`, `components`, a package's `src`; not scripts, tools, configs, tests): logs go through the shared logger.
- **ast-grep `core`**: `no-sync-fs-in-runtime` (`fs/promises` and `Promise.all` instead of `readFileSync` and friends; sync stays fine in scripts, tools, configs, tests) and `no-hand-written-validation-regex` (a date, email, URL, slug, phone or postal code is `isIsoDate` of `@krizaka/time`, `isEmail`, `isHttpUrl`, `isSlug`, `isE164Phone`, `isCanadianPostalCode` of @krizaka/time).
- **ast-grep, the coding standard** (the `krizaka-engineering` skill): `no-long-function` (core: a function body over 60 lines does more than one job — split it), `no-hand-money-math` (core: `cents / 100`, `amount * 100` — money is integer minor units, `formatMoney` of @krizaka/intl), `no-hand-intl-format` (core: `new Intl.DateTimeFormat` / `NumberFormat`, `toLocaleDateString` — `formatDate`, `formatMoney`, `formatNumber` of @krizaka/intl) and `no-raw-fetch-in-client` (web: `fetch` in a `"use client"` file — `krizakaFetch` inside `useQuery` / `useMutation` of @krizaka/query). A repository records each at its count on the bump (`npx krizaka-sg-ratchet --update`); the counts only go down.
- **ast-grep, fail-closed** (ADR-022, krizaka-internal#1972: no green without proof; core, read scripts, tools and tests, `.mjs` included): `no-fail-open-secret` (`process.env.X_KEY ?? ""` / `|| ""` for a key, token, secret or password: a missing value becomes an empty string), `no-bare-skip` (`.skip`, `.fixme`, `xit` without `// quarantine: <issue> <yyyy-mm-dd>` on the line above), `no-unchecked-sent-log` (`console.log(`sent to ${x}`)` printed without asserting `x`, see @krizaka/contract) and `no-swallowed-catch-success` (a `catch` in a script that is empty or returns / exits success). Add `"*.mjs"` to the Tsx `languageGlobs` of the repository's `sgconfig.yml` so the scripts are read.
- **ast-grep, no raw video** (web, krizaka-internal#3273): `no-raw-video` refuses a JSX `<video>` and `createElement("video", …)`; use `MediaCarousel`, `VideoPlayer`, `VerticalVideo`, `PausableLoop` or `media-player` of `@krizaka/ui` (ADR « library first »). The rule ships to products: krizaka-ui's own sources do not adopt the web set. A product adopting it records its existing count once with `npm run sg:ratchet:update` (the new rule is « not recorded » until then); the count only goes down as the players migrate.
- **ast-grep, every app uses `@krizaka/ui`** (web, krizaka-internal#3569): `no-raw-control` refuses a raw `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>` and `<dialog>` in an app's `.tsx` and names the component to import (`Button`, `Input` / `Textarea` / `Select`, `DataTable`, `Dialog`; a `type="hidden"` input is no control); `no-local-ui-copy` refuses a function or `const` declared locally under a name `@krizaka/ui` exports (`Button`, `DataTable`, `Tabs`, `SiteFooter`…; `export default function Page` is Next's convention, not a copy). The name list is generated from the exports of the installed `@krizaka/ui` (`pnpm run gen:ui-names` in this package; a test fails when the committed rule is behind), never typed by hand. A legitimate raw element or local component (an SVG chart's focus target, an e-mail template) takes a written reason, read by the rule: `// ui-allow: <reason>` on the line above (`{/* ui-allow: <reason> */}` among JSX children); an empty reason does not count. Both rules are in the `web` set (the `next-app` profile: an app adopts the set in its `sgconfig.yml`); `krizaka-ui` does not, it defines the components. An app records its existing count once with `krizaka-sg-ratchet --update`; the count only goes down.
- **`krizaka-ratchet`** counts them per rule (`code/curly`, `code/max-depth`, `code/max-nested-callbacks`, `code/no-console`; total `codeRules`); `krizaka-sg-ratchet` counts the two ast-grep rules. Both only go down.
- Constants out of the logic: `no-unjustified-numeric-export` (core) already refuses an unjustified numeric export; words belong in messages, numbers in the domain's settings module.

## ast-grep pack and the SEO check

One source for the code rules (ADR-013, `docs/standards/guards.md`): the repositories carry no copy of `sg-ratchet.mjs`, of the rules or of `check-seo-family.mjs`.

- **Rules by set**, files in `node_modules/@krizaka/config/ast-grep/<set>`: `core` (sync fs in runtime code, hand-written validation regex, hand-written time arithmetic, ambient clock, env and db in domain code, enum compare, `enum`, numeric exports, `types.ts` at a package root), `web` (hand-made nav, hand-made language switch, hard-coded default media, hand-made footer — `SiteFooter` with `org`, hand-typed family name — `org.family` of `@krizaka/org`, raw video — `no-raw-video`), `html` (raw `innerHTML`). The domain rules read `packages/*/src`, `apps/*/lib`, `src` and `lib`.
- **A repository's `sgconfig.yml`** names the sets it adopts and its own rules (each local rule is a file in `rules/` with its test in `rule-tests/`, and a comment saying why it is not shared):

  ```yaml
  ruleDirs:
    - node_modules/@krizaka/config/ast-grep/core
    - node_modules/@krizaka/config/ast-grep/web
    - rules
  testConfigs:
    - testDir: rule-tests
  languageGlobs:
    Tsx: ["*.ts", "*.mts"]
  ```

- **`krizaka-sg-ratchet`** runs `ast-grep scan`, counts the violations per rule and refuses any increase against `sg-ratchet.json` (`--update` lowers the counts, records a new rule, never raises one). The rules are those of the `ruleDirs`.
- **`krizaka-seo-family --base http://localhost:3000 --host https://www.example.com …`** is the SEO contract of every site of the family (robots.txt, sitemap, llms.txt, canonical, Open Graph, JSON-LD, noindex); its flags are in the header of `bin/krizaka-seo-family.mjs`.
- The rules' tests are in `ast-grep/rule-tests` and run with this package's `pnpm test`.

### Every app uses the `@krizaka` packages (app set, krizaka-internal#3582)

`no-local-lib-copy` (the `app` set of the ast-grep pack, for an app that consumes the packages: krizaka-ts itself, where they
are defined, does not adopt it) refuses a function, class, interface, type or `const` declared locally under a name a
`@krizaka/*` package of krizaka-ts exports (`createOutbox`, `OrganizeError`, `addHours`…). The list is generated from the
exports of the packages (`pnpm run gen:package-exports`; a test fails when the committed rule is behind), only distinctive
names count (two words, 8 characters: `Query` or `Clock` stay free). An implementation of a package's port under the same
name takes a written reason, read by the rule: `// lib-allow: <reason>` on the line above. The bypass of a facade is the
`krizaka-first-<domain>` rules above, extended with the pairs the packages declare. An app records its existing hits once
(`krizaka-sg-ratchet --update`, `krizaka-known-violations`); the counts only go down.
