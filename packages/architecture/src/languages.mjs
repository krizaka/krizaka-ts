// What changes from one language to the next: the component a file belongs to inside its container, and what its imports point
// to. TypeScript and JavaScript stay in `imports.mjs`; Java, Rust and Python are here, one small entry each.
import { posix } from "node:path";

import { localTarget, packageOf, specifiersOf } from "./imports.mjs";

const JAVA_ROOT = /(?:^|\/)src\/main\/java\//;
// One statement of one trimmed line: a formatter writes these with single spaces.
const JAVA_IMPORT = /^import (?:static )?([\w.]+)/;
const RUST_USE = /^(?:pub )?use (\w+)(?:::(\w+))?/;
const PYTHON_IMPORT = /^(?:from|import) ([.\w]+)/;
const RUST_ROOTS = new Set(["lib", "main", "mod"]);

const BY_EXTENSION = [
  [/\.[cm]?[jt]sx?$/, "npm"],
  [/\.java$/, "maven"],
  [/\.rs$/, "cargo"],
  [/\.py$/, "python"],
  [/\.tf$/, "terraform"],
];

/** The ecosystem whose containers a source file belongs to; undefined for anything else (an env declaration). */
export const ecosystemOf = (path) => BY_EXTENSION.find(([re]) => re.test(path))?.[1];

/** Is the path inside a Java source root, where a folder is a package whatever its name (`port/out`)? */
export const inJavaSources = (path) => /(?:^|\/)src\/(?:main|test)\/java(?:\/|$)/.test(path);

const insideOf = (dir, path) => (dir === "." ? path : path.slice(dir.length + 1));
const firstFolder = (segments) => (segments.length < 2 ? "root" : segments[0]);
const withoutExtension = (name) => name.replace(/\.\w+$/, "");

/** The component of a path inside its container, by the container's ecosystem. */
const COMPONENT = {
  npm: (path) => firstFolder(path.replace(/^src\//, "").split("/")),
  /** The package. */
  maven: (path) => {
    const inside = path.split(JAVA_ROOT)[1];
    return inside?.includes("/") ? posix.dirname(inside).replaceAll("/", ".") : "root";
  },
  /** The module at the top of the crate: a folder or a file of `src/`. */
  cargo: (path) => {
    const top = withoutExtension(path.replace(/^src\//, "").split("/")[0]);
    return RUST_ROOTS.has(top) ? "root" : top;
  },
  /** The sub-package of the project's package (`src/<package>/<component>/`), else the first folder. */
  python: (path) => (path.startsWith("src/") ? firstFolder(path.split("/").slice(2)) : firstFolder(path.split("/"))),
  /** The file of the stack: Terraform has no folder inside one. */
  terraform: (path) => withoutExtension(path.split("/")[0]),
};

/** The component of a path inside its container: a package, a module or the first folder; `root` for loose files. */
export const componentOf = (container, path) => COMPONENT[container.ecosystem](insideOf(container.dir, path));

const commonSegments = (lists) => {
  const [first = [], ...rest] = lists;
  const end = first.findIndex((segment, i) => rest.some((other) => other[i] !== segment));
  return end < 0 ? first.length : end;
};

/** The short name of each component of one container: a Java package without the part all of them share. */
export function shortNames(container, components) {
  const names = [...components];
  if (container.ecosystem !== "maven") return new Map(names.map((n) => [n, n]));
  const shared = commonSegments(names.map((n) => n.split(".")));
  return new Map(
    names.map((n) => {
      const segments = n.split(".");
      return [n, segments.slice(shared).join(".") || segments.at(-1)];
    }),
  );
}

/** What a pattern finds at the start of each line of a source. */
const statements = (re, source) =>
  source.split("\n").flatMap((line) => {
    const found = re.exec(line.trim());
    return found ? [found.slice(1)] : [];
  });

/** The containers of each Java package, from the folders of the source files: `Map<package, container[]>`. */
export function javaPackages(containers, paths, containerOf) {
  const packages = new Map();
  for (const path of paths.filter((p) => JAVA_ROOT.test(p))) {
    const container = containerOf(path);
    if (!container) continue;
    const name = componentOf(container, path);
    const owners = packages.get(name) ?? [];
    if (!owners.includes(container)) packages.set(name, [...owners, container]);
  }
  return packages;
}

/** The package an imported Java name is in: the longest known prefix (a nested class and a static member end it). */
function packageOfName(name, packages) {
  const segments = name.split(".");
  while (segments.length && !packages.has(segments.join("."))) segments.pop();
  return segments.length ? segments.join(".") : undefined;
}

const javaImports = (source, { container, packages }) =>
  statements(JAVA_IMPORT, source).flatMap(([name]) => {
    const found = packageOfName(name, packages);
    if (!found) return [];
    const owners = packages.get(found);
    if (!owners.includes(container)) return [{ kind: "package", name: owners[0].name }];
    return [{ kind: "local", target: posix.join(container.dir, "src/main/java", found.replaceAll(".", "/"), "x") }];
  });

const rustImports = (source, { container, containers }) =>
  statements(RUST_USE, source).flatMap(([root, module]) => {
    if (root === "crate") return module ? [{ kind: "local", target: posix.join(container.dir, "src", module) }] : [];
    const crate = containers.find((c) => c.ecosystem === "cargo" && c.crate === root);
    return crate ? [{ kind: "package", name: crate.name }] : [];
  });

/** The path of an absolute or relative Python module, when the container holds its top package. */
function pythonTarget(name, { path, container, folders }) {
  const dots = /^\.*/.exec(name)[0].length;
  const inside = name.slice(dots).replaceAll(".", "/");
  if (dots) return posix.join(posix.dirname(path), "../".repeat(dots - 1), inside, "x");
  const base = ["src", "."]
    .map((d) => posix.join(container.dir, d))
    .find((d) => folders.has(posix.join(d, inside.split("/")[0])));
  return base && posix.join(base, inside, "x");
}

const pythonImports = (source, context) =>
  statements(PYTHON_IMPORT, source).flatMap(([name]) => {
    const target = pythonTarget(name, context);
    return target ? [{ kind: "local", target }] : [];
  });

const npmImports = (source, { path, container }) =>
  specifiersOf(source).flatMap((spec) => {
    const name = packageOf(spec);
    if (name) return [{ kind: "package", name }];
    const target = localTarget(spec, path, container.dir);
    return target ? [{ kind: "local", target }] : [];
  });

const IMPORTS = {
  npm: npmImports,
  maven: javaImports,
  cargo: rustImports,
  python: pythonImports,
  terraform: () => [],
};

/** What a source file imports: a container by name, or a path of its own container. */
export const importsOf = (source, context) => IMPORTS[context.container.ecosystem](source, context);
