# @krizaka/architecture

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- e19ee31: The levels under a container come from the code. `@krizaka/architecture/code` reads the repository's codegraph index and returns its components, their classes, records, functions and types with their lines, comment, members and links in both directions, and says when the index is behind the files; `krizaka-architecture code <repo>` prints it. `buildC4` now finds the containers of every ecosystem a repository holds (crates, Python projects and Terraform stacks beside npm workspaces and Maven modules, nested modules included) and the packages of a Maven module as its components.

## 2.1.0

No changes in this release.

## 2.0.0

### Major Changes

- 26cbfc9: One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
  The jump of the number asks nothing of your code: this change alters no export.
  
  - A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
  - A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
  - A breaking change in one package is a major of all of them.

## 0.4.0

### Minor Changes

- d78e38a: `layoutViews` takes `translations` (`{ <locale>: { path, text } }`) and returns each language's views with the hash of its file; a string without its translation, or a translation no view draws, is refused (rule `translations`). `staleSources(layout, files)` says whether a committed layout was made from the files as they are now. The CLI: `layout --translations <locale>=file.json` and `check <views.json> --model … [--base …] [--translations …]` (krizaka-internal#4184).

## 0.3.1

### Patch Changes

- 79a6d53: SonarCloud smells cleared (second batch), behaviour unchanged: readonly sets, linear regular expressions, `replaceAll`, optional chains. The coverage reports now include the package's own `.js` / `.mjs` sources, and `@krizaka/org` keeps its default pictures and demo cast as JSON files. A contact e-mail address with an empty domain label (`a@b..c`) is no longer accepted by `@krizaka/coupons` and `@krizaka/mail`.

## 0.3.0

### Minor Changes

- ae9aa3e: `layoutViews(model, options)` and `krizaka-architecture layout`: check a LikeC4 model with the org's rules and lay its views out at build time (deterministic, with the sources' sha256 and the check's verdict), or lay out the containers view of a `buildC4` result. Exports the view types `ArchView`, `ArchNode`, `ArchEdge`, `Box`, `Point` and the typed `ArchitectureModelError`. New pinned dependency: `@likec4/language-services` 1.60.0.

## 0.2.1

### Patch Changes

- ae09f3f: yaml 2.8.3 (security advisories GHSA for yaml < 2.8.3)

## 0.2.0

### Minor Changes

- 5afd8cd: @krizaka/architecture 0.2.0: every container carries its version and the org dependencies that build it (the lockfile's version for npm, the pin otherwise; an imported BOM and the org parent for Maven), through `unitsOf(files)` for npm workspaces, the Maven reactor, crates and Python projects; `buildC4FromFiles(files, { name })` gives the same view as `buildC4(dir)` from a map of files (a tarball, a fixture). Every manifest is read with its parser (`yaml`, `smol-toml`, `fast-xml-parser`, pinned), so the package is no longer dependency-free and a POM description's entities are now decoded (`&amp;` → `&`). The three levels are otherwise unchanged (krizaka-internal#1920, ADR-027).

## 0.1.0

### Minor Changes

- 5bb3169: New package: the C4 view of a repository generated from its code (containers from the workspaces or Maven modules, components from the folders, the imports between them, external services from the env declarations), as JSON and text, with a `krizaka-architecture <repo> --out <file>` CLI that runs on a local checkout (krizaka/.github#371).
