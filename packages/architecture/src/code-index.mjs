// Reading a repository's codegraph index (`.codegraph/codegraph.db`, a SQLite file made by `codegraph init`): its symbols, the
// links between them and the hash of each file it read. Opened read-only; nothing is written. Kept apart from the package's main
// entry, which reads no database.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { asc } from "./order.mjs";

const INDEX = ".codegraph/codegraph.db";
/** Links the index guessed (a callback, a name alone) are not facts. */
const GUESSED = "heuristic";

/** The repository has no index, or one this reader cannot read. */
export class CodeIndexError extends Error {
  name = "CodeIndexError";
}

/** The rows of the index: `{ commit, files: Map<path, sha256>, generated: Set<path>, nodes, edges }`. */
export function readIndex(root) {
  const path = join(root, INDEX);
  if (!existsSync(path)) throw new CodeIndexError(`no code index in ${root}: run \`codegraph init\` there`);
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const all = (sql, ...values) => db.prepare(sql).all(...values);
    return {
      commit: all("SELECT value FROM project_metadata WHERE key = 'indexed_at_commit'")[0]?.value ?? null,
      files: new Map(all("SELECT path, content_hash AS hash FROM files").map((f) => [f.path, f.hash])),
      generated: new Set(all("SELECT path FROM files WHERE generated = 1").map((f) => f.path)),
      nodes: all(
        `SELECT id, kind, name, file_path AS file, start_line AS start, end_line AS "end", docstring AS doc, signature, visibility,
                is_exported AS exported FROM nodes ORDER BY file_path, start_line, end_line DESC, id`,
      ),
      edges: all("SELECT source, target, kind FROM edges WHERE provenance IS NOT ?", GUESSED),
    };
  } catch (cause) {
    throw new CodeIndexError(`the code index of ${root} cannot be read: ${cause.message}`, { cause });
  } finally {
    db.close();
  }
}

/** A folder whose name starts with a dot holds a tool's files: the index leaves it out, so its absence says nothing. */
const inDotFolder = (path) => /(?:^|\/)\.[^/]+\//.test(path);
/** The longest a line is on average in code a person wrote: above it, or all on one unended line, the file is a built bundle. */
const WRITTEN_LINE = 200;
const isBundle = (text) => !text.includes("\n") || text.length / text.trimEnd().split("\n").length > WRITTEN_LINE;
const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

/**
 * The age of the index against the source files on disk now: `current`, or `stale` with the files changed since, added since and
 * gone. Compared by content, so a checkout that only touched the dates is current.
 */
export function ageOf(root, index, files, paths) {
  const onDisk = new Set(paths);
  const changed = paths.filter((p) => index.files.has(p) && index.files.get(p) !== sha256(join(root, p)));
  const added = paths.filter((p) => !index.files.has(p) && !inDotFolder(p) && !isBundle(files.get(p)));
  const removed = [...index.files.keys()].filter((p) => !onDisk.has(p) && !existsSync(join(root, p))).sort(asc);
  const state = changed.length + added.length + removed.length ? "stale" : "current";
  return { state, commit: index.commit, changed, added, removed };
}
