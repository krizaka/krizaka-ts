// The levels under a container, from the code itself: its components, the classes, functions and types inside each one, and who
// uses whom. Computed from the repository's codegraph index when asked (`krizaka-internal#8732`): nothing is written by hand and
// nothing is written in the repository. The ids of containers and components are those of `buildC4`.
import { basename, resolve } from "node:path";

import { componentId, containerId } from "./c4.mjs";
import { ageOf, readIndex } from "./code-index.mjs";
import { classify, filesOfCheckout, jsonOf, textOf } from "./files.mjs";
import { componentOf, ecosystemOf, shortNames } from "./languages.mjs";
import { asc } from "./order.mjs";
import { containerOfPath, containersOf } from "./scan.mjs";

export { CodeIndexError } from "./code-index.mjs";
export const CODE_SCHEMA = "krizaka.code/1";

/** The index's kinds that are a unit of their own, with the word we show. */
const UNIT_KINDS = new Map([
  ["class", "class"],
  ["interface", "interface"],
  ["enum", "enum"],
  ["struct", "struct"],
  ["trait", "trait"],
  ["type_alias", "type"],
  ["function", "function"],
  ["module", "module"],
]);
/** In Java everything is inside a type: a function at the top of a file belongs to a record the index did not name. */
const JAVA_KINDS = new Set(["class", "interface", "enum"]);
const MEMBER_KINDS = new Set(["method", "function", "field", "property", "constant", "enum_member"]);
/** Nodes that are a place, not a thing one can use. */
const PLACES = new Set(["file", "namespace", "import"]);
const RUST_TESTS = /^\s*#\[cfg\(test\)\]/;
const PACKAGE_INFO = /(?:^|\/)package-info\.java$/;

/** The words of a comment: no Javadoc tag block, no markup, one paragraph. */
function wordsOf(doc) {
  const text = String(doc ?? "")
    .split("\n")
    .map((line) => line.replace(/^\s*(?:\/\*\*?|\*\/|\*|\/\/[/!]?)/, "").trim());
  const tags = text.findIndex((line) => line.startsWith("@"));
  return (tags < 0 ? text : text.slice(0, tags))
    .join(" ")
    .replace(/\*\/\s*$/, "")
    .replace(/<\/?[a-z][a-z0-9]*>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\{@\w+ ([^{}]*)\}/g, "$1")
    .trim();
}

/** The `/** … *\/` block that ends just above a line (annotations between the two are skipped). */
function commentAbove(lines, at) {
  let end = at - 1;
  while (end >= 0 && /^\s*(?:@|$)/.test(lines[end])) end -= 1;
  if (!lines[end]?.trimEnd().endsWith("*/")) return "";
  let start = end;
  while (start > 0 && !lines[start].includes("/**")) start -= 1;
  return wordsOf(lines.slice(start, end + 1).join("\n"));
}

const stemOf = (path) => basename(path).replace(/\.\w+$/, "");

/** The record a Java file declares, which the index lists only by its methods; undefined when the file declares none. */
function recordOf(path, text) {
  const name = stemOf(path);
  const lines = text.trimEnd().split("\n");
  const at = lines.findIndex((line) => /\brecord\s/.test(line) && line.split(/\brecord\s+/)[1]?.startsWith(name));
  if (at < 0) return undefined;
  return {
    id: `record:${path}`,
    kind: "record",
    name,
    file: path,
    start: at + 1,
    end: lines.length,
    doc: commentAbove(lines, at),
    exported: 1,
  };
}

const groupBy = (items, keyOf) => {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
};

/** The line the tests of a Rust file start at: what is under it is not the code of the crate. */
function endOfCode(path, text) {
  if (!path.endsWith(".rs")) return Infinity;
  const at = text.split("\n").findIndex((line) => RUST_TESTS.test(line));
  return at < 0 ? Infinity : at + 1;
}

/** The top-level units of one file: what the index names, and the Java record it does not. */
function unitsOfFile(path, nodes, text) {
  const java = path.endsWith(".java");
  const limit = endOfCode(path, text);
  const named = nodes.filter((n) => (java ? JAVA_KINDS : UNIT_KINDS).has(n.kind) && n.start < limit);
  const record = java && !named.some((n) => n.name === stemOf(path)) ? recordOf(path, text) : undefined;
  const all = [record, ...named].filter(Boolean);
  return all.filter(
    (n) =>
      !all.some(
        (o) =>
          o !== n && o.start <= n.start && o.end >= n.end && !(o.start === n.start && o.end === n.end && o.id > n.id),
      ),
  );
}

/** Which unit each symbol of the index belongs to: itself, the unit that contains it, else the one around its line. */
class Owners {
  #parents;
  #units = new Map();
  #byFile;
  constructor(units, edges) {
    for (const u of units) this.#units.set(u.node.id, u);
    this.#byFile = groupBy(units, (u) => u.file);
    this.#parents = groupBy(
      edges.filter((e) => e.kind === "contains"),
      (e) => e.target,
    );
  }
  #containing(id, seen = new Set()) {
    if (this.#units.has(id)) return this.#units.get(id);
    if (seen.has(id)) return undefined;
    seen.add(id);
    for (const { source } of this.#parents.get(id) ?? []) {
      const found = this.#containing(source, seen);
      if (found) return found;
    }
    return undefined;
  }
  of(node) {
    const around = (u) => u.lines[0] <= node.start && u.lines[1] >= node.end;
    return this.#containing(node.id) ?? this.#byFile.get(node.file)?.find(around);
  }
}

/** The links between two sets of ends, counted, with their kinds. */
class Links {
  #map = new Map();
  add(from, to, kind) {
    const key = `${from}\n${to}`;
    const link = this.#map.get(key) ?? { from, to, kinds: new Set(), count: 0 };
    link.kinds.add(kind);
    link.count += 1;
    this.#map.set(key, link);
  }
  list() {
    return [...this.#map.values()]
      .map((l) => ({ ...l, kinds: [...l.kinds].sort(asc) }))
      .sort((a, b) => asc(a.from, b.from) || asc(a.to, b.to));
  }
}

/** Every container a container depends on, itself included, through its dependencies' dependencies. */
function reachOf(containers) {
  const byName = new Map(containers.map((c) => [c.name, c]));
  const reach = (c, seen = new Set()) => {
    if (seen.has(c)) return seen;
    seen.add(c);
    c.deps.filter((d) => byName.has(d)).forEach((d) => reach(byName.get(d), seen));
    return seen;
  };
  return new Map(containers.map((c) => [c, reach(c)]));
}

/** Where each source file is: `Map<path, { container, component }>`. */
function placesOf(containers, paths) {
  const places = new Map();
  for (const path of paths) {
    const container = containerOfPath(containers, path, ecosystemOf(path));
    if (container) places.set(path, { container, component: componentId(container, componentOf(container, path)) });
  }
  return places;
}

/** Ids a reader can follow: the file and the name, and the line when a file has two of that name. */
function withIds(units) {
  const seen = new Map();
  for (const u of units) seen.set(`${u.file}#${u.name}`, (seen.get(`${u.file}#${u.name}`) ?? 0) + 1);
  return units.map((u) => {
    const id = `${u.file}#${u.name}`;
    return { ...u, id: seen.get(id) > 1 ? `${id}@${u.lines[0]}` : id };
  });
}

function readUnits(index, places, files, stale) {
  const byFile = groupBy(
    index.nodes.filter((n) => places.has(n.file)),
    (n) => n.file,
  );
  const units = [...places.keys()].flatMap((path) => {
    const nodes = byFile.get(path);
    if (!nodes) return [];
    const { container, component } = places.get(path);
    return unitsOfFile(path, nodes, textOf(files, path)).map((node) => ({
      node,
      container: containerId(container),
      component,
      kind: UNIT_KINDS.get(node.kind) ?? node.kind,
      name: node.name,
      file: path,
      lines: [node.start, node.end],
      comment: wordsOf(node.doc),
      exported: Boolean(node.exported) || node.visibility === "public",
      stale: stale.has(path),
      members: [],
    }));
  });
  return withIds(units).sort((a, b) => asc(a.component, b.component) || asc(a.file, b.file) || a.lines[0] - b.lines[0]);
}

function addMembers(nodes, owners) {
  for (const n of nodes) {
    const unit = MEMBER_KINDS.has(n.kind) ? owners.of(n) : undefined;
    // A function inside a function is a detail of it; in a type it is a method.
    if (!unit || unit.node.id === n.id || unit.kind === "function") continue;
    unit.members.push({
      kind: n.kind === "function" ? "method" : n.kind,
      name: n.name,
      signature: n.signature ?? "",
      visibility: n.visibility ?? null,
      line: n.start,
    });
  }
}

/** Does a file write a name? The index sometimes resolves a call by its method's name alone, to a type the file never names. */
function namesIn(files) {
  const words = new Map();
  return (path, name) => {
    if (!words.has(path)) words.set(path, new Set(textOf(files, path).match(/[\w$]+/g)));
    return words.get(path).has(name);
  };
}

/**
 * The links of the index lifted to the units and to the components. Kept: what stays in a container or goes to one it depends on,
 * and whose target the file names. A call on a value whose type is never written is missed, rather than a false one shown.
 */
function readLinks({ index, places, owners, containers, files }) {
  const byId = new Map(index.nodes.map((n) => [n.id, n]));
  const reach = reachOf(containers);
  const names = namesIn(files);
  const units = new Links();
  const components = new Links();
  for (const { source, target, kind } of index.edges) {
    const [from, to] = [byId.get(source), byId.get(target)];
    const [a, b] = [places.get(from?.file), places.get(to?.file)];
    if (kind === "contains" || !a || !b || to.kind === "import" || !reach.get(a.container).has(b.container)) continue;
    const used = owners.of(to);
    if (from.file !== to.file && used && !names(from.file, used.name)) continue;
    if (a.component !== b.component) components.add(a.component, b.component, kind);
    const user = PLACES.has(from.kind) || PLACES.has(to.kind) ? undefined : owners.of(from);
    if (user && used && user !== used) units.add(user.id, used.id, kind);
  }
  return { units: units.list(), components: components.list() };
}

/** Each item with the ids it uses and the ids that use it. */
function withEnds(items, links) {
  const uses = groupBy(links, (l) => l.from);
  const usedBy = groupBy(links, (l) => l.to);
  return items.map((item) => ({
    ...item,
    uses: (uses.get(item.id) ?? []).map((l) => l.to),
    usedBy: (usedBy.get(item.id) ?? []).map((l) => l.from),
  }));
}

function readComponents({ containers, places, units, files }) {
  const paths = groupBy([...places.keys()], (p) => places.get(p).component);
  const unitsIn = groupBy(units, (u) => u.component);
  const names = new Map();
  for (const c of containers) {
    const inside = [...places].filter(([, p]) => p.container === c).map(([path]) => componentOf(c, path));
    for (const [component, name] of shortNames(c, new Set(inside))) names.set(componentId(c, component), name);
  }
  return [...paths]
    .map(([id, own]) => {
      const info = own.find((p) => PACKAGE_INFO.test(p));
      const text = info ? textOf(files, info).split("\n") : [];
      const at = text.findIndex((line) => line.startsWith("package "));
      return {
        id,
        container: containerId(places.get(own[0]).container),
        name: names.get(id),
        comment: at > 0 ? commentAbove(text, at) : "",
        files: own,
        fileCount: own.length,
        unitCount: unitsIn.get(id)?.length ?? 0,
      };
    })
    .sort((a, b) => asc(a.id, b.id));
}

const withoutNode = (unit) => Object.fromEntries(Object.entries(unit).filter(([key]) => key !== "node"));

/**
 * The code of a checkout, from its codegraph index: `{ schema, repo, index, components, componentLinks, units, links }`. `index`
 * says whether the index is behind the files, and which ones; a unit of a changed file is `stale`.
 * @throws {CodeIndexError} when the repository has no index
 */
export function buildCode(root) {
  const index = readIndex(root);
  const files = filesOfCheckout(root);
  const repo = jsonOf(files, "package.json")?.name ?? basename(resolve(root));
  const paths = classify(files).code;
  const age = ageOf(root, index, files, paths);
  const containers = containersOf(files, repo);
  const written = paths.filter((p) => index.files.has(p) && !index.generated.has(p));
  const places = placesOf(containers, written);
  const found = readUnits(index, places, files, new Set(age.changed));
  const owners = new Owners(found, index.edges);
  addMembers(index.nodes, owners);
  const links = readLinks({ index, places, owners, containers, files });
  const units = found.map(withoutNode);
  return {
    schema: CODE_SCHEMA,
    repo,
    index: age,
    components: withEnds(readComponents({ containers, places, units, files }), links.components),
    componentLinks: links.components,
    units: withEnds(units, links.units),
    links: links.units,
  };
}

/** One component of `buildCode`'s result: itself, its units and every link that touches one of them; undefined when unknown. */
export function codeOfComponent(code, id) {
  const component = code.components.find((c) => c.id === id);
  if (!component) return undefined;
  const units = code.units.filter((u) => u.component === id);
  const own = new Set(units.map((u) => u.id));
  return { component, units, links: code.links.filter((l) => own.has(l.from) || own.has(l.to)) };
}
