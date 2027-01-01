# @krizaka/architecture

The C4 view of a repository, **generated from its code and its manifests** (krizaka/.github#355; ADR-013: one source per rule set;
ADR-027: the one generator of a repository's current state). It runs on a local checkout or on a map of files and gives the same
output wherever it runs, so every page that reads it shows the architecture of the code on `main`, not of what is deployed.

Since 0.2.0 it is **no longer dependency-free**: it reads each manifest with its parser — `yaml` (pnpm workspace and lockfile),
`smol-toml` (Cargo, pyproject) and `fast-xml-parser` (Maven), pinned — because ADR-026 refuses a regex over a structured format.

```bash
npx krizaka-architecture ../my-repo --out c4.json                 # the three levels
npx krizaka-architecture ../my-repo --level containers            # one level, { level, nodes, edges }, on stdout
npx krizaka-architecture ../my-repo --out c4.json --text c4.md    # plus the text version
```

```js
import { buildC4, buildC4FromFiles, toText, unitsOf } from "@krizaka/architecture";
const c4 = buildC4("/path/to/checkout"); // { schema: "krizaka.c4/1", repo, levels: { context, containers, components } }
const same = buildC4FromFiles(files, { name: "my-repo" }); // files: Map<repo-relative path, text>, e.g. from a tarball
const units = unitsOf(files); // every unit with its version and the org dependencies that build it
```

Also exported: `isOrgPackage` (per ecosystem), `baseVersion` (`^0.19.0` → `0.19.0`) and `globMatches` (a workspace glob against
a directory).

## Down to the code (`@krizaka/architecture/code`)

The levels under a container, from the code: its components, the classes, records, functions and types inside each, and who uses
whom. Read from the repository's [codegraph](https://github.com/colbymchenry/codegraph) index (`.codegraph/codegraph.db`), computed
when asked: nothing is written by hand, nothing is written in the repository.

```js
import { buildCode, codeOfComponent } from "@krizaka/architecture/code";
const code = buildCode("/path/to/checkout"); // { schema: "krizaka.code/1", repo, index, components, componentLinks, units, links }
const part = codeOfComponent(code, "component:web/org.demo.web"); // { component, units, links }
```

```bash
npx krizaka-architecture code ../my-repo --out code.json
npx krizaka-architecture code ../my-repo --component component:web/org.demo.web
```

- A **unit** has its `file`, `lines`, `comment`, `members`, and the ids it `uses` and is `usedBy`. Its component and container have
  the ids `buildC4` gives them.
- `index` says if the index is behind the files, by content: `state` (`current` or `stale`), `commit`, and the files `changed`, `added`
  and `removed`. A unit of a changed file is `stale`: show it as such, never as current.
- A link is kept only inside a container or towards one it depends on, and only when the file names its target. A call on a value whose
  type is never written is missed, and a link between two services (HTTP, messages) is not in the code's own links.
- No index: `buildCode` throws a `CodeIndexError`. It needs `node:sqlite` (Node ≥ 22.13); the main entry does not load it.

## Laying views out (`layoutViews`, build time)

One layout step for every consumer (a blog, a docs site; the drawing is `@krizaka/ui`'s, which imports only the types
`ArchView`, `ArchNode`, `ArchEdge`, `Box` and `Point` from here). `layoutViews(model, options)` checks a LikeC4 model with the
org's rules, lays its views out with LikeC4's own parser and Graphviz, and returns the geometry — no network, no setting, the
same sources give the same JSON.

```js
import { buildC4, layoutViews, ArchitectureModelError } from "@krizaka/architecture";
const out = await layoutViews([{ path: "agents.c4", text }], { base: orgFiles, system: "platform.tooling" });
// { schema: "krizaka.layout/1", tool, sources: { model, base }  (sha256 of each file),
//   check: { status: "ok", system, errors: [], elements }, views: ArchView[] }
const containers = await layoutViews(buildC4("/path/to/checkout")); // the containers view of a repo, no hand-written model
```

`model` is a LikeC4 text, `[{ path, text }]` or the C4 `buildC4` returns. Options: `base` (the org's `specification.c4` and
`org.c4`: a model then writes no specification), `system` (a model only extends this system: every element it adds lives
inside it), `views` (ids to return, in this order; the implicit `index` landscape only when named). A model the check refuses
throws an `ArchitectureModelError` whose `rule` (`model`, `no-specification`, `home`, `views`) and `problems` (`path`, `line`,
`message`) say why. A dynamic view's edges carry their `step`; an edge Graphviz drew against its rank is `back` (its points run
from the target to the source). `@likec4/language-services` is pinned and does the parsing (ADR-026).

```bash
npx krizaka-architecture layout model.c4 --out views.json --base specification.c4 --base org.c4 --system platform.tooling
npx krizaka-architecture layout ../my-repo --out views.json     # a directory: its containers view, through buildC4
```

Exit 0 when laid out, 1 with the rule when the model is refused, 2 on a bad call.

### In another language, and proving a committed layout is current

`translations: { fr: { path, text } }` lays the views out once and returns them in each language too
(`translations.fr = { path, sha256, views }`): the same geometry, every title, technology, description and edge label replaced
by its words from a JSON object. A string the views draw without its translation, or a translation no view draws, is refused
(rule `translations`), so the words follow the model.

A site that commits its layout proves it current with `staleSources(layout, { model, base, translations })`: the list of files
whose sha256 differs from the one the layout was made from, that it was not made from, or that it was made from and are not
passed (empty: current). No parser, no network: a check in CI needs only the files.

```bash
npx krizaka-architecture layout agents.c4 --out lib/architecture.json --base specification.c4 --base org.c4 --system agents \
  --translations fr=agents.fr.json
npx krizaka-architecture check lib/architecture.json --model agents.c4 --base specification.c4 --base org.c4 \
  --translations fr=agents.fr.json      # 0 current, 1 stale (names the file), 2 a bad call
```

## The units and their versions (`unitsOf`)

A unit is what a manifest declares, each with `path`, `manifest`, `ecosystem`, `language`, `name`, `version`, `published` (an org
package others can depend on) and `dependsOn`: its **org dependencies** (`@krizaka/*`, `com.krizaka*`, `krizaka-*` crates,
`krizaka*` Python packages), each with the `range` the manifest says, `have` — the version that builds the unit — and `from`
(`lockfile` or `range`), `dev`, and for Maven `parent`.

| Ecosystem | Units                                                                                                        | The version that builds it                                                                                                     |
| :-------- | :----------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| npm       | the root `package.json` and every workspace member (`pnpm-workspace.yaml`, `workspaces`; `**` and `!` globs) | `pnpm-lock.yaml` importers, else `package-lock.json` (per workspace, then hoisted at the root), else the range's plain version |
| Maven     | the root `pom.xml` and its `<module>`s, recursively; `packaging` and `modules`                               | the declared version (properties resolved); an imported BOM and the org parent are dependencies, a managed one says `managed`  |
| Cargo     | every `Cargo.toml` with a `[package]` (`publish = false` is not published)                                   | the version, or the git `tag` / `rev`                                                                                          |
| Python    | every `pyproject.toml` with a `[project]`, else a `requirements.txt` in a folder of its own                  | the PEP 508 specifier as the range                                                                                             |

A manifest that does not parse is left out, never thrown. Container nodes of the `containers` level carry their unit's
`ecosystem`, `language`, `version`, `published` and `dependsOn` when the manifest at their directory says one.

## What is read

| Level        | Nodes                                                                                                                                                                                                                                                                                                                                                                                                     | Edges                                                                                                      |
| :----------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| `context`    | the system (the repo) and what it reaches: external services, Krizaka libraries                                                                                                                                                                                                                                                                                                                           | system `reads` an external service, `uses` the libraries                                                   |
| `containers` | every ecosystem the repository holds: npm/yarn `workspaces` and `pnpm-workspace.yaml` packages (`app` or `library`; a Next.js, Expo, Vite, Express, Fastify or Hono dependency, or `apps/`, makes an app), Maven `<module>`s (an aggregator is its modules), crates, Python projects, the Terraform folders under `stacks/`, or the root package alone; each with its unit's version and org dependencies | container `uses` another (a declared dependency or an import) and `reads` an external service              |
| `components` | TypeScript: the first folder under `src/` (or the container root) of each container; Java: the package; Rust: the top module; Python: the sub-package; Terraform: the file; `root` for loose files                                                                                                                                                                                                        | component `imports` component (relative and `@/` imports), `uses` a container, `reads` an external service |

External services come from the **env declarations** (`lib/env.ts`, `env.ts`, `.env.example`) and `process.env.X` reads, by the org contexts
(`DATABASE_`, `AUTH_`, `MEDIA_`, `MAIL_`, `PUSH_`, `PAYMENTS_`, `REALTIME_`, `ABUSE_`, `OBSERVABILITY_`, `AI_`): a vendor is a value, so it never
appears (`MAIL_PROVIDER=mailgun` is « Mail provider »). `APP_` and `OPERATOR_` are the app's own settings, not external services.

Every node lists the **files behind it** (repo-relative, capped at 200, `fileCount` is the true number) and every edge the files that
cause it (capped at 20). Tests, stories, `node_modules`, `dist`, `.next`, `target` are left out. The output is deterministic (sorted, no date):
a diff of two runs is a diff of the architecture.

## Calling it from a script

A script runs it on a local checkout and reads `{ nodes, edges, level }`:

```js
import { execFileSync } from "node:child_process";
const level = JSON.parse(
  execFileSync("npx", ["--yes", "@krizaka/architecture", repoPath, "--level", "containers"], { encoding: "utf8" }),
);
```

Not in this package: the intent and the target (the LikeC4 models of each system's home, ADR-027), the joins across repositories
(latest tags, behind, links) and the drawing: the org's architecture assembler in krizaka/.github `tools/architecture/` reads this
package's output for every repository.
