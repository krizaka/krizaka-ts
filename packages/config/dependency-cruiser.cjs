// The shared dependency-cruiser rules of a Krizaka app (the stack ADR, decision S11; « Krizaka first », krizaka-ui#609 and
// #612). dependency-cruiser carries the IMPORT rules of the family, ESLint the framework ones (krizaka/.github
// docs/quality-controls.md §4, §7). An app extends it and adds its own:
//
//   // .dependency-cruiser.cjs
//   module.exports = { extends: "@krizaka/config/dependency-cruiser", forbidden: [/* the app's rules */] };
//
// dependency-cruiser concatenates `forbidden` and merges `options`. CommonJS: dependency-cruiser requires its configs.
//
// - `krizaka-first-<domain>`: one rule per domain of covered-domains.json (dates, i18n, query, icons, ui): an app never
//   imports the library a Krizaka package owns; the message names the Krizaka home. A Krizaka package in node_modules is
//   the facade and is never checked. A monorepo whose own packages are the facades says where they live:
//   `require("@krizaka/config/dependency-cruiser").withOptions({ exemptFrom: ["(^|/)packages/"] })`.
// - `no-circular`, `not-to-unresolvable`, `not-to-dev-dep`: the three every repository owes.
// - `layer-*`: the layers of the family's standard (krizaka/.github docs/standards/architecture.md), for a repository that says
//   where they are: `withOptions({ layers: { domain: ["^src/domain/"] } })`. Without `layers`, none of them exists.
// - The known violations of an app that adopts the rules late: see README, « Known violations » (krizaka-known-violations).

const { coveredDomains, domainMessage, domainPattern, refusedPattern, ruleName } = require("./covered-domains.cjs");

const NODE_MODULES = "(^|/)node_modules/";
/** Files that may import a dev dependency: tests, stories, scripts and the tools' own configuration. */
const DEV_FILES = String.raw`(^|/)(tests?|__tests__|__mocks__|e2e|scripts|\.storybook|stories)/|[.](spec|test|stories|config)[.](js|mjs|cjs|jsx|ts|mts|cts|tsx)$|(^|/)\.[^/]+rc[.](js|cjs|mjs|ts)$|(^|/)\.dependency-cruiser[.]cjs$`;

/** The tests alone: `app/stories/page.tsx` is a page. */
const TEST_FILES = "(^|/)__(tests|mocks)__/|[.](spec|test|stories)[.][a-z]+$|^(tests?|e2e|scripts)/";

/** @param {string[]} packages names, `prefix*` or `@scope/*`, as in covered-domains.json */
const anyOf = (packages) => packages.map(refusedPattern);
const SQL = anyOf([
  "drizzle-orm",
  "pg",
  "postgres",
  "mysql2",
  "better-sqlite3",
  "kysely",
  "knex",
  "typeorm",
  "@prisma/*",
  "@neondatabase/*",
  "@krizaka/db",
]);
/** The other databases: a store holds them, and nothing forbids them to an entry by name. */
const DATABASE = [...SQL, ...anyOf(["mongodb", "mongoose", "redis", "ioredis"])];
const WEB = anyOf(["next", "react", "react-dom", "express", "fastify", "hono", "koa"]);
/** What draws: a framework for the domain. */
const [UI = ""] = anyOf(["@krizaka/ui"]);
const HTTP = anyOf(["http", "https", "node:http", "node:https", "axios", "got", "ky", "node-fetch", "undici"]);
const ENVIRONMENT = ["(^|/)env(/|[.][a-z]+$)", ...anyOf(["@t3-oss/*", "server-only"])];

// dependency-cruiser refuses a rule whose pattern nests its repetitions or holds more than 25 of them, all places of a rule together:
// the patterns below are written for that.

/** What Next.js itself calls: an entry, whatever the address is named (`app/services/page.tsx`). */
const NEXT_ENTRY = "(?:.*/|)app/(?:.*/|)(?:page|layout|route|template|default|actions)[.]";

/**
 * A folder or a file of that name (`rules/`, `rules.ts`), or a file that ends with it (`price-rules.ts`, `price.rules.ts`). Never an
 * entry of Next.js, nor a `.tsx`, which draws: `components/terms-of-service.tsx` is no service.
 * @param {string} names
 */
const named = (names) =>
  `^(?!${NEXT_ENTRY}|.*[jt]sx$)(?:.*/|)(?:(?:${names})/|(?:[^/]*[.-]|)(?:${names})[.][cm]?[jt]s$)`;

const USUAL_NAMES = {
  domain: "domain|rules",
  application: "application|services?",
  ports: "ports?",
  persistence: "persistence|stores?|repository|repositories|db",
  adapters: "adapters?|messaging",
};
const ENTRIES = "routes?|controllers?|jobs?";
/** Where the five layers of the standard are, by the usual names of the family. `persistence` is the part of the adapters that holds SQL. A lone `routes.ts` is a table of addresses, no entry. */
const USUAL_PLACES = {
  ...Object.fromEntries(Object.entries(USUAL_NAMES).map(([layer, names]) => [layer, [named(names)]])),
  entry: [
    `^(?:${NEXT_ENTRY}|(?:src/|)(?:middleware|proxy)[.]|(?:.*/|)(?:(?:${ENTRIES})/|(?:[^/]*[.-](?:${ENTRIES})|route|controllers?|jobs?)[.][cm]?[jt]s$))`,
  ],
};
/** The two boundaries a path's name cannot tell: they are held where a repository declares them. */
const DECLARED_ONLY = ["client", "features"];

/** What ends the comment of a rule whose layer is declared empty: `krizaka-known-violations` then lets it match nothing. */
const EMPTY_ON_PURPOSE = "Empty on purpose: ";

/**
 * @typedef {string[] | { path?: string[], empty: string }} Layer the path patterns of a layer; `empty` is the reason it matches no file
 * @typedef {"domain" | "application" | "ports" | "persistence" | "adapters" | "entry" | "client" | "features"} LayerName
 * @typedef {Partial<Record<LayerName, Layer>> | { none: string }} Layers `none`: the reason this repository has no layers
 */

/**
 * The places of every layer: declared, or the usual ones.
 * @param {Partial<Record<LayerName, Layer>>} declared
 * @returns {Record<LayerName, { path: string[], folders: string[], empty?: string }>}
 */
function placesOf(declared) {
  const names = [...Object.keys(USUAL_PLACES), ...DECLARED_ONLY];
  const unknown = Object.keys(declared).filter((name) => !names.includes(name));
  if (unknown.length > 0) throw new Error(`Unknown layer ${unknown.join(", ")}: the layers are ${names.join(", ")}.`);
  const place = (/** @type {string} */ name) => {
    const usual = /** @type {Record<string, string[]>} */ (USUAL_PLACES)[name];
    const layer = /** @type {Record<string, Layer | undefined>} */ (declared)[name];
    const { path, empty } = Array.isArray(layer) ? { path: layer, empty: undefined } : (layer ?? {});
    if (path?.length === 0)
      throw new Error(
        `Layer ${name} has no place: give its paths, or the reason it is empty (\`{ empty: "reason" }\`).`,
      );
    const usualFolders = name in USUAL_NAMES ? [usualFolder(/** @type {keyof typeof USUAL_NAMES} */ (name))] : [];
    return { path: path ?? usual ?? [], folders: path ? path.map(folderOf) : usualFolders, empty };
  };
  return /** @type {ReturnType<typeof placesOf>} */ (Object.fromEntries(names.map((name) => [name, place(name)])));
}

/** @param {keyof typeof USUAL_NAMES} layer */
const usualFolder = (layer) => `^(?:.*/|)(?:${USUAL_NAMES[layer]})/`;

/** An escape, or the opening of a group that captures. In a class, `[(]` then also takes `?` and `:`, which no path holds. */
const TOKEN = /\\.|\(\?<\w+>|\((?!\?)/g;
/** A declared place without a group of its own, so that `$1` is the rule's. @param {string} place */
const uncaptured = (place) => place.replace(TOKEN, (token) => (token.startsWith("(") ? "(?:" : token));

/** A declared place as the folder it names, with or without its last slash. @param {string} place */
const folderOf = (place) => `(?:${uncaptured(place)})(?:(?<=/)|/)`;

/** What lies inside the folders a folder holds (`adapters/<name>/…`), their index apart: that is the way in. @param {string} folder */
const insideOf = (folder) => `${folder}[^/]+/(?!index[.])`;

/**
 * One rule per place, so that a place that matches no file is seen even beside one that does.
 * @param {Layers | undefined} layers
 * @returns {Record<string, unknown>[]}
 */
function layerRules(layers) {
  if (layers === undefined) return [];
  if ("none" in layers) {
    if (!layers.none) throw new Error("`layers: { none }` takes the reason this repository has no layers.");
    return [];
  }
  const places = placesOf(layers);
  const adapters = [...places.persistence.path, ...places.adapters.path];
  /** @param {LayerName} layer @param {string} comment */
  const explain = (layer, comment) =>
    places[layer].empty ? `${comment} ${EMPTY_ON_PURPOSE}${places[layer].empty}` : comment;
  const notFrom = {
    // an adapter keeps its name inside a service's folder: the file is that first
    application: [NODE_MODULES, DEV_FILES, ...adapters],
    entry: [NODE_MODULES, TEST_FILES],
  };
  /** A file of the domain or of the ports is no adapter, whatever its name (`ports/invoice-store.ts`). */
  const core = [...places.domain.folders, ...places.ports.folders];
  /**
   * @param {string} name
   * @param {LayerName} layer
   * @param {string} comment
   * @param {{ path: string[], pathNot?: string[], dependencyTypesNot?: string[] }} to
   */
  const rule = (name, layer, comment, to) =>
    places[layer].path.map((path) => ({
      name,
      severity: "error",
      comment: explain(layer, comment),
      from: { path, pathNot: /** @type {Record<string, string[]>} */ (notFrom)[layer] ?? [NODE_MODULES, DEV_FILES] },
      to,
    }));
  /** The files an adapter layer holds outside its folders (`mail-adapter.ts`), after the folder, which says which adapter it is. @param {LayerName} layer @param {number} index */
  const elsewhere = (layer, index) => (layer === "adapters" ? `|${uncaptured(places[layer].path[index] ?? "")}` : "");
  /**
   * From one folder of a layer to the inside of another: of the same layer, or of `others`.
   * @param {string} name
   * @param {LayerName} layer
   * @param {string} comment
   * @param {string[]} [others]
   */
  const insideIsPrivate = (name, layer, comment, others = []) =>
    places[layer].folders.map((folder, index, folders) => ({
      name,
      severity: "error",
      comment: explain(layer, comment),
      from: { path: `${folder}(?:([^/]+)/|)${elsewhere(layer, index)}`, pathNot: [NODE_MODULES, DEV_FILES] },
      to: { path: [...folders, ...others].map(insideOf), pathNot: [`${folder}$1/`] },
    }));
  const ADAPTER_INSIDE =
    "An adapter never imports the inside of another: go through its index, or move what both need to a module of its own.";
  return [
    ...rule(
      "layer-domain-is-pure",
      "domain",
      "The domain imports itself, the language and value types: no framework, no database, no HTTP, no environment. Pass the value in, or move the call to an adapter behind a port.",
      { path: [...DATABASE, ...WEB, UI, ...HTTP, ...ENVIRONMENT, ...adapters], pathNot: core },
    ),
    ...rule(
      "layer-application-uses-ports",
      "application",
      "A service imports the domain and the ports: no adapter, no SQL, no web type. Declare what it needs as a port, and let an adapter implement it.",
      { path: [...DATABASE, ...WEB, ...adapters], pathNot: core },
    ),
    ...rule(
      "layer-ports-know-no-adapter",
      "ports",
      "A port says what the application needs; it never imports the adapter that answers.",
      { path: adapters, pathNot: core },
    ),
    ...rule(
      "layer-persistence-knows-no-route",
      "persistence",
      "The persistence implements a port; it never imports a route.",
      { path: places.entry.path },
    ),
    ...rule("layer-adapter-knows-no-route", "adapters", "An adapter implements a port; it never imports a route.", {
      path: places.entry.path,
    }),
    ...insideIsPrivate("layer-adapter-inside-is-private", "adapters", ADAPTER_INSIDE, places.persistence.folders),
    // the persistence is one adapter: its own folders may know each other; what lies in an adapter's folder is held above
    ...places.persistence.path.map((path) => ({
      name: "layer-adapter-inside-is-private",
      severity: "error",
      comment: explain("persistence", ADAPTER_INSIDE),
      from: { path, pathNot: [NODE_MODULES, DEV_FILES, ...places.adapters.folders] },
      to: { path: places.adapters.folders.map(insideOf) },
    })),
    ...rule(
      "layer-entry-calls-the-application",
      "entry",
      "A route, a page or a job calls the application: no SQL and no persistence adapter. Move the query to a store behind a port, and call the service.",
      { path: [...SQL, ...places.persistence.path], pathNot: core },
    ),
    ...rule(
      "layer-client-imports-no-server",
      "client",
      "A client module never imports server code: it would be sent to the browser, or break the build. Fetch the data on the server and pass it as props.",
      {
        path: [...DATABASE, ...ENVIRONMENT, ...places.persistence.path],
        pathNot: core,
        dependencyTypesNot: ["type-only"],
      },
    ),
    ...insideIsPrivate(
      "layer-feature-inside-is-private",
      "features",
      "A feature never imports the inside of another: go through its index, or move what both need to a shared module.",
    ),
  ];
}

/**
 * The preset, for an app whose own sources are everything outside node_modules.
 * @param {{ exemptFrom?: string[], layers?: Layers }} [options] `layers`: where the layers of the standard are (README, « The layers »);
 *   `exemptFrom`: path patterns of the Krizaka packages that live in this repository
 *   (they are the facades: they wrap the library, so they may import it).
 * @returns {{ forbidden: Record<string, unknown>[], options: Record<string, unknown> }} an `IConfiguration` of dependency-cruiser
 */
function createConfig({ exemptFrom = [], layers } = {}) {
  const exempt = [NODE_MODULES, ...exemptFrom];
  return {
    forbidden: [
      ...coveredDomains.map((domain) => ({
        name: ruleName(domain),
        severity: "error",
        comment: domainMessage(domain),
        // the app's own sources; the @krizaka/* packages in node_modules are where the library belongs
        from: { pathNot: exempt },
        // resolved (node_modules/…) or not (a package the app does not declare)
        to: { path: domainPattern(domain) },
      })),
      {
        name: "no-circular",
        severity: "error",
        comment:
          "A cycle makes the order of loading a matter of luck and blocks tree shaking: move what both sides need to a third module.",
        from: {},
        to: { circular: true },
      },
      {
        name: "not-to-unresolvable",
        severity: "error",
        comment:
          "The import points to nothing: a missing file, a missing dependency or a ghost dependency that only works by hoisting. Declare it in package.json or fix the path.",
        from: {},
        to: { couldNotResolve: true },
      },
      {
        name: "not-to-dev-dep",
        severity: "error",
        comment:
          "Production code imports a devDependency: it is not installed in production. Move the package to `dependencies` (or `peerDependencies`, for a library whose consumer installs it), or the import to a test.",
        from: { pathNot: [NODE_MODULES, DEV_FILES] },
        // a package that is also a peer dependency (the library declares it for its consumer, and keeps a copy to test with) is installed where it is used
        to: {
          dependencyTypes: ["npm-dev"],
          dependencyTypesNot: ["type-only", "npm-peer"],
          pathNot: ["node_modules/@types/"],
        },
      },
      ...layerRules(layers),
    ],
    options: {
      doNotFollow: { path: NODE_MODULES },
      tsPreCompilationDeps: true,
      enhancedResolveOptions: {
        exportsFields: ["exports"],
        conditionNames: ["import", "require", "node", "default"],
      },
    },
  };
}

module.exports = createConfig();
// not enumerable: dependency-cruiser validates the keys of the configuration it loads
Object.defineProperty(module.exports, "withOptions", { value: createConfig, enumerable: false });
Object.defineProperty(module.exports, "EMPTY_ON_PURPOSE", { value: EMPTY_ON_PURPOSE, enumerable: false });
/** The layer rules of this preset whose place must match a file (`krizaka-known-violations`): never a rule of the repository's own. */
Object.defineProperty(module.exports, "WATCHED_RULES", {
  value: [
    "layer-domain-is-pure",
    "layer-application-uses-ports",
    "layer-ports-know-no-adapter",
    "layer-persistence-knows-no-route",
    "layer-adapter-knows-no-route",
    "layer-entry-calls-the-application",
    "layer-client-imports-no-server",
    "layer-feature-inside-is-private",
  ],
  enumerable: false,
});
