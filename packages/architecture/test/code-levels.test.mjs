import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { buildCode, CodeIndexError, codeOfComponent } from "../src/code.mjs";

const cli = join(dirname(fileURLToPath(import.meta.url)), "../src/cli.mjs");
const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const write = (root, path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const sha = (text) => createHash("sha256").update(text).digest("hex");

/** The tables of a codegraph index the reader uses, filled from `{ files, nodes, edges }`. */
function index(root, { files, nodes, edges }) {
  mkdirSync(join(root, ".codegraph"), { recursive: true });
  const db = new DatabaseSync(join(root, ".codegraph/codegraph.db"));
  db.exec(`
    CREATE TABLE files (path TEXT PRIMARY KEY, content_hash TEXT, language TEXT, generated INTEGER DEFAULT 0);
    CREATE TABLE nodes (id TEXT PRIMARY KEY, kind TEXT, name TEXT, file_path TEXT, language TEXT, start_line INTEGER,
      end_line INTEGER, docstring TEXT, signature TEXT, visibility TEXT, is_exported INTEGER);
    CREATE TABLE edges (source TEXT, target TEXT, kind TEXT, provenance TEXT);
    CREATE TABLE project_metadata (key TEXT, value TEXT);
    INSERT INTO project_metadata VALUES ('indexed_at_commit', 'abc123');`);
  for (const [path, text] of Object.entries(files))
    db.prepare("INSERT INTO files VALUES (?, ?, ?, 0)").run(path, sha(text), "java");
  for (const n of nodes)
    db.prepare("INSERT INTO nodes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      n.id,
      n.kind,
      n.name,
      n.file,
      n.language ?? "java",
      n.lines[0],
      n.lines[1],
      n.doc ?? null,
      n.signature ?? null,
      n.visibility ?? "public",
      n.exported ?? 0,
    );
  for (const [source, target, kind, provenance] of edges)
    db.prepare("INSERT INTO edges VALUES (?, ?, ?, ?)").run(source, target, kind, provenance ?? null);
  db.close();
}

const POM = (id, deps = []) =>
  `<project><artifactId>${id}</artifactId><dependencies>${deps.map((d) => `<dependency><groupId>g</groupId><artifactId>${d}</artifactId></dependency>`).join("")}</dependencies></project>`;
const JAVA = "web/src/main/java/org/demo/";

/** A Maven repository of three modules: `web` depends on `core`, nothing depends on `other`. `storeIn` is Store's package. */
function shop({ storeIn = "store" } = {}) {
  const root = mkdtempSync(join(tmpdir(), "code-"));
  dirs.push(root);
  const files = {
    [`${JAVA}web/App.java`]:
      "package org.demo.web;\n/** Sells. */\npublic class App {\n  Store store; Sale sale; // other.Money\n}\n",
    [`${JAVA}${storeIn}/Store.java`]: `package org.demo.${storeIn};\npublic interface Store {\n  void put();\n}\n`,
    [`${JAVA}web/Sale.java`]:
      "package org.demo.web;\n\n/**\n * One {@code sale}.\n *\n * @param id its id\n */\n@Audited\npublic record Sale(String id) {\n  int total() { return Money.of(0); }\n}\n",
    [`${JAVA}web/package-info.java`]: "/** The {@link App} and its sales. */\npackage org.demo.web;\n",
    "core/src/main/java/org/demo/core/Money.java": "package org.demo.core;\npublic class Money {}\n",
    "other/src/main/java/org/demo/other/Money.java": "package org.demo.other;\npublic class Money {}\n",
  };
  write(
    root,
    "pom.xml",
    "<project><modules><module>core</module><module>other</module><module>web</module></modules></project>",
  );
  write(root, "core/pom.xml", POM("core"));
  write(root, "other/pom.xml", POM("other"));
  write(root, "web/pom.xml", POM("web", ["core"]));
  for (const [path, text] of Object.entries(files)) write(root, path, text);
  const app = `${JAVA}web/App.java`;
  const store = `${JAVA}${storeIn}/Store.java`;
  const sale = `${JAVA}web/Sale.java`;
  index(root, {
    files,
    nodes: [
      { id: "ns", kind: "namespace", name: "org.demo.web", file: app, lines: [1, 1] },
      { id: "app", kind: "class", name: "App", file: app, lines: [3, 5], doc: "Sells.\n@see Store" },
      { id: "sell", kind: "method", name: "sell", file: app, lines: [4, 4], signature: "void ()" },
      { id: "store", kind: "interface", name: "Store", file: store, lines: [2, 4] },
      { id: "put", kind: "method", name: "put", file: store, lines: [3, 3] },
      { id: "total", kind: "function", name: "total", file: sale, lines: [10, 10], signature: "int ()" },
      {
        id: "money",
        kind: "class",
        name: "Money",
        file: "core/src/main/java/org/demo/core/Money.java",
        lines: [2, 2],
      },
      {
        id: "stranger",
        kind: "class",
        name: "Money",
        file: "other/src/main/java/org/demo/other/Money.java",
        lines: [2, 2],
      },
    ],
    edges: [
      ["app", "sell", "contains"],
      ["store", "put", "contains"],
      ["sell", "put", "calls"],
      ["app", "store", "references"],
      ["sell", "total", "calls"],
      ["total", "money", "instantiates"],
      ["sell", "stranger", "calls"],
      ["put", "app", "calls", "heuristic"],
    ],
  });
  return { root, app, store, sale };
}

const unit = (code, name) => code.units.find((u) => u.name === name && u.container !== "container:other");
const WEB = "component:web/org.demo.web";

describe("the levels under a container", () => {
  it("a class carries its lines and links", () => {
    const { root, app, store } = shop();
    const code = buildCode(root);
    const web = codeOfComponent(code, WEB);
    const found = web.units.find((u) => u.name === "App");
    assert.equal(found.kind, "class");
    assert.equal(found.file, app);
    assert.deepEqual(found.lines, [3, 5]);
    assert.equal(found.comment, "Sells.");
    assert.deepEqual(found.members, [
      { kind: "method", name: "sell", signature: "void ()", visibility: "public", line: 4 },
    ]);
    assert.deepEqual(found.uses, [unit(code, "Store").id, unit(code, "Sale").id]);
    assert.deepEqual(unit(code, "Store").file, store);
    const other = codeOfComponent(code, unit(code, "Store").component);
    assert.deepEqual(other.units[0].usedBy, [found.id]);
    assert.deepEqual(
      web.links.map((l) => [l.from, l.to, l.kinds, l.count]).filter(([, to]) => to === unit(code, "Store").id),
      [[found.id, unit(code, "Store").id, ["calls", "references"], 2]],
    );
  });

  it("a component carries its files, the comment of its package and its links in both directions", () => {
    const { root } = shop();
    const code = buildCode(root);
    const web = codeOfComponent(code, WEB).component;
    assert.equal(web.name, "web");
    assert.equal(web.container, "container:web");
    assert.equal(web.comment, "The App and its sales.");
    assert.deepEqual([web.fileCount, web.unitCount], [3, 2]);
    assert.deepEqual(web.uses, ["component:core/org.demo.core", "component:web/org.demo.store"]);
    assert.deepEqual(codeOfComponent(code, "component:core/org.demo.core").component.usedBy, [WEB]);
  });

  it("a record the index does not name is read from its file, with its comment", () => {
    const sale = unit(buildCode(shop().root), "Sale");
    assert.equal(sale.kind, "record");
    assert.deepEqual(sale.lines, [9, 11]);
    assert.equal(sale.comment, "One sale.");
    assert.deepEqual(
      sale.members.map((m) => m.name),
      ["total"],
    );
  });

  it("a link to a container that is not a dependency, or one the index guessed, is left out", () => {
    const code = buildCode(shop().root);
    const ends = code.links.flatMap((l) => [l.from, l.to]);
    assert.ok(!ends.some((id) => id.includes("other/")));
    assert.ok(!code.links.some((l) => l.from === unit(code, "Store").id));
  });

  it("a link to a type the file never names is left out", () => {
    const { root, app } = shop();
    writeFileSync(join(root, app), "package org.demo.web;\npublic class App {\n  Store store;\n\n}\n");
    const code = buildCode(root);
    assert.deepEqual(unit(code, "App").uses, [unit(code, "Store").id]);
  });

  it("a moved class changes its component", () => {
    const at = (storeIn) => unit(buildCode(shop({ storeIn }).root), "Store").component;
    assert.equal(at("store"), "component:web/org.demo.store");
    assert.equal(at("vault"), "component:web/org.demo.vault");
  });
});

describe("the age of the index", () => {
  it("a tool's dot folder, an installed Python, a bundle and a generated file say nothing about it", () => {
    const { root, store } = shop();
    write(root, ".github/hooks/a.mjs", "export const a = 1;");
    write(root, "static/app.js", "a();".repeat(100));
    write(root, "env-tool/pyvenv.cfg", "");
    write(root, "env-tool/lib/b.py", "b = 1");
    const db = new DatabaseSync(join(root, ".codegraph/codegraph.db"));
    db.prepare("UPDATE files SET generated = 1 WHERE path = ?").run(store);
    db.close();
    const code = buildCode(root);
    assert.equal(code.index.state, "current");
    assert.equal(unit(code, "Store"), undefined);
  });

  it("says the index is current, and the commit it was made from", () => {
    assert.deepEqual(buildCode(shop().root).index, {
      state: "current",
      commit: "abc123",
      changed: [],
      added: [],
      removed: [],
    });
  });

  it("a changed file is reported stale", () => {
    const { root, app, store, sale } = shop();
    writeFileSync(join(root, app), "package org.demo.web;\n\n\npublic class App {}\n");
    rmSync(join(root, store));
    write(root, `${JAVA}web/New.java`, "package org.demo.web;\nclass New {}\n");
    const code = buildCode(root);
    assert.equal(code.index.state, "stale");
    assert.deepEqual(code.index.changed, [app]);
    assert.deepEqual(code.index.removed, [store]);
    assert.deepEqual(code.index.added, [`${JAVA}web/New.java`]);
    const { units } = codeOfComponent(code, WEB);
    assert.deepEqual(
      units.map((u) => [u.name, u.stale]),
      [
        ["App", true],
        ["Sale", false],
      ],
    );
    assert.ok(units.every((u) => u.file === app || u.file === sale));
  });

  it("a repository without an index, or an unknown component, is said, not guessed", () => {
    const root = mkdtempSync(join(tmpdir(), "code-"));
    dirs.push(root);
    assert.throws(() => buildCode(root), CodeIndexError);
    assert.equal(codeOfComponent(buildCode(shop().root), "component:web/nope"), undefined);
  });
});

describe("TypeScript and Rust", () => {
  it("lists functions, types and structs, never a test of the file or a nested one", () => {
    const root = mkdtempSync(join(tmpdir(), "code-"));
    dirs.push(root);
    const files = {
      "src/cart/add.ts":
        "export function add() {\n  function inner() {}\n  inner();\n}\nexport type Line = { id: string };\nconst hidden = 1;\n",
      "crates/core/src/grants.rs":
        "pub struct Grant;\nimpl Grant {\n  fn open() {}\n}\n#[cfg(test)]\nmod tests {\n  fn opens() {}\n}\n",
    };
    write(root, "package.json", JSON.stringify({ name: "solo" }));
    write(root, "crates/core/Cargo.toml", '[package]\nname = "core"');
    for (const [path, text] of Object.entries(files)) write(root, path, text);
    const ts = { file: "src/cart/add.ts", language: "typescript" };
    const rs = { file: "crates/core/src/grants.rs", language: "rust" };
    index(root, {
      files,
      nodes: [
        { ...ts, id: "add", kind: "function", name: "add", lines: [1, 4], exported: 1 },
        { ...ts, id: "inner", kind: "function", name: "inner", lines: [2, 2] },
        { ...ts, id: "line", kind: "type_alias", name: "Line", lines: [5, 5], exported: 1 },
        { ...ts, id: "hidden", kind: "constant", name: "hidden", lines: [6, 6] },
        { ...rs, id: "grant", kind: "struct", name: "Grant", lines: [1, 1] },
        { ...rs, id: "open", kind: "method", name: "open", lines: [3, 3] },
        { ...rs, id: "opens", kind: "function", name: "opens", lines: [7, 7] },
      ],
      edges: [["grant", "open", "contains"]],
    });
    const code = buildCode(root);
    assert.deepEqual(
      code.units.map((u) => [u.component, u.kind, u.name, u.members.map((m) => m.name)]),
      [
        ["component:core/grants", "struct", "Grant", ["open"]],
        ["component:solo/cart", "function", "add", []],
        ["component:solo/cart", "type", "Line", []],
      ],
    );
  });
});

describe("the command", () => {
  it("prints the code of a repository or of one component", () => {
    const { root } = shop();
    const run = (...args) => JSON.parse(execFileSync("node", [cli, "code", root, ...args], { encoding: "utf8" }));
    assert.equal(run().schema, "krizaka.code/1");
    assert.equal(run("--component", WEB).component.id, WEB);
    assert.throws(() => execFileSync("node", [cli, "code", root, "--component", "x"], { stdio: "pipe" }), /failed/);
    assert.throws(() => execFileSync("node", [cli, "code", "/nope"], { stdio: "pipe" }), /failed/);
  });
});
