// The facts of a repository's files: its containers (workspace packages, Maven modules, crates, Python projects, Terraform
// stacks) with the unit each one is, its source files with what each imports and reads.
import { posix } from "node:path";

import { parse as parseToml } from "smol-toml";

import { classify, crateManifests, jsonOf, mavenModules, stackDirs, textOf, workspaceDirs } from "./files.mjs";
import { envNamesOf } from "./imports.mjs";
import { componentOf, ecosystemOf, importsOf, javaPackages } from "./languages.mjs";
import { asc } from "./order.mjs";
import { readPom, unitsOf } from "./units.mjs";

const FRAMEWORKS = [
  ["next", "Next.js", true],
  ["expo", "Expo", true],
  ["react-native", "React Native", true],
  ["vite", "Vite", true],
  ["express", "Express", true],
  ["fastify", "Fastify", true],
  ["hono", "Hono", true],
];

const npmContainer = (files, dir, repo) => {
  const pkg = jsonOf(files, posix.join(dir, "package.json")) ?? {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
  const framework = FRAMEWORKS.find(([name]) => name in (pkg.dependencies ?? {}));
  const app = /^apps?\//.test(dir) || Boolean(framework?.[2]) || Boolean(pkg.private && pkg.scripts?.start);
  return {
    dir,
    name: pkg.name ?? (dir === "." ? repo : posix.basename(dir)),
    description: pkg.description ?? "",
    kind: app ? "app" : "library",
    technology: framework?.[1] ?? "TypeScript",
    ecosystem: "npm",
    deps: Object.keys(deps),
    manifest: posix.join(dir, "package.json"),
  };
};

const mavenContainer = (files, dir) => {
  const pom = readPom(textOf(files, posix.join(dir, "pom.xml")));
  return {
    dir,
    name: pom?.artifactId ?? posix.basename(dir),
    description: pom?.description ?? "",
    kind: "module",
    technology: "Maven",
    ecosystem: "maven",
    deps: pom?.dependencyIds ?? [],
    manifest: posix.join(dir, "pom.xml"),
  };
};

const tomlOf = (files, path) => {
  try {
    return parseToml(textOf(files, path));
  } catch {
    return undefined;
  }
};

const cargoContainer = (files, manifest) => {
  const toml = tomlOf(files, manifest);
  if (!toml?.package?.name) return [];
  const dir = posix.dirname(manifest);
  const deps = Object.keys(toml.dependencies ?? {});
  const tauri = deps.includes("tauri") && files.has(posix.join(dir, "src/main.rs"));
  return [
    {
      dir,
      name: toml.package.name,
      crate: toml.package.name.replaceAll("-", "_"),
      description: typeof toml.package.description === "string" ? toml.package.description : "",
      kind: files.has(posix.join(dir, "src/main.rs")) ? "app" : "library",
      technology: tauri ? "Tauri" : "Rust",
      ecosystem: "cargo",
      deps,
      manifest,
    },
  ];
};

const pythonContainer = (files, { path, name, manifest }) => ({
  dir: path,
  name: name ?? posix.basename(path),
  description: tomlOf(files, manifest)?.project?.description ?? "",
  kind: "app",
  technology: "Python",
  ecosystem: "python",
  deps: [],
  manifest,
});

const stackContainer = (files, dir) => ({
  dir,
  name: dir.split("stacks/").at(-1),
  description: "",
  kind: "module",
  technology: "Terraform",
  ecosystem: "terraform",
  deps: [],
  manifest: [...files.keys()].filter((p) => posix.dirname(p) === dir && p.endsWith(".tf")).sort(asc)[0],
});

/** Two containers of one name (a desktop app and its crate): the later one says its ecosystem, and its siblings follow. */
function namedApart(containers) {
  const taken = new Set();
  const renamed = new Map();
  const out = containers.map((c) => {
    const name = taken.has(c.name) ? `${c.name} (${c.ecosystem})` : c.name;
    if (name !== c.name) renamed.set(`${c.ecosystem}:${c.name}`, name);
    taken.add(name);
    return { ...c, name };
  });
  return out.map((c) => ({ ...c, deps: c.deps.map((d) => renamed.get(`${c.ecosystem}:${d}`) ?? d) }));
}

/** The containers of a repository, of every ecosystem it holds; the root package alone when there is no other. */
export function containersOf(files, repo, units = unitsOf(files)) {
  const found = [
    ...workspaceDirs(files).map((d) => npmContainer(files, d, repo)),
    ...mavenModules(files).map((d) => mavenContainer(files, d)),
    ...crateManifests(files).flatMap((m) => cargoContainer(files, m)),
    ...stackDirs(files).map((d) => stackContainer(files, d)),
    ...units.filter((u) => u.ecosystem === "python").map((u) => pythonContainer(files, u)),
  ];
  const npm = found.some((c) => c.ecosystem === "npm" || c.ecosystem === "maven");
  const alone = !npm && jsonOf(files, "package.json") ? [npmContainer(files, ".", repo)] : [];
  return namedApart([...alone, ...found]);
}

/** The container a repo path belongs to: the deepest directory that contains it, among those of the ecosystem when one is said. */
export const containerOfPath = (containers, path, ecosystem) =>
  containers
    .filter((c) => (!ecosystem || c.ecosystem === ecosystem) && (c.dir === "." || path.startsWith(`${c.dir}/`)))
    .sort((a, b) => b.dir.length - a.dir.length)[0];

const factsOf = (files, context, path) => {
  const container = containerOfPath(context.containers, path, ecosystemOf(path));
  if (!container) return undefined;
  const source = textOf(files, path);
  return {
    path,
    container,
    component: componentOf(container, path),
    imports: importsOf(source, { ...context, container, path }),
    envs: envNamesOf(source, { declaration: false }),
  };
};

/** Every folder that holds a file, itself or deeper. */
function foldersOf(paths) {
  const folders = new Set();
  for (const path of paths)
    for (let dir = posix.dirname(path); dir !== "." && !folders.has(dir); dir = posix.dirname(dir)) folders.add(dir);
  return folders;
}

const declarationsOf = (files, containers, paths) =>
  paths.flatMap((path) => {
    const container = containerOfPath(containers, path);
    return container ? [{ path, container, names: envNamesOf(textOf(files, path), { declaration: true }) }] : [];
  });

/** Everything the C4 levels are built from: `name` is the repository's name when its root package.json has none. */
export function scan(files, name) {
  const repo = jsonOf(files, "package.json")?.name ?? name;
  const units = unitsOf(files);
  const containers = containersOf(files, repo, units);
  const found = classify(files);
  const context = {
    containers,
    folders: foldersOf(found.code),
    packages: javaPackages(containers, found.code, (path) => containerOfPath(containers, path, "maven")),
  };
  return {
    repo,
    containers,
    units,
    files: found.code.map((p) => factsOf(files, context, p)).filter(Boolean),
    declarations: declarationsOf(files, containers, found.env),
    testCount: found.tests.length,
  };
}
