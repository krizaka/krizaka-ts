/** A thing the code declares at the top of a file. `record` is Java's, `type` a TypeScript or Rust alias, `module` Terraform's. */
export type CodeUnitKind =
  "class" | "interface" | "record" | "enum" | "struct" | "trait" | "type" | "function" | "module";

export interface CodeMember {
  kind: "method" | "field" | "property" | "constant" | "enum_member";
  name: string;
  signature: string;
  visibility: string | null;
  line: number;
}

/** What links one item to the others of its kind: ids, sorted. */
export interface CodeEnds {
  uses: string[];
  usedBy: string[];
}

export interface CodeUnit extends CodeEnds {
  /** `<file>#<name>`, and `@<line>` when a file declares the name twice. */
  id: string;
  kind: CodeUnitKind;
  name: string;
  /** The id of its component and of its container, as in `buildC4`. */
  component: string;
  container: string;
  /** Repo-relative. */
  file: string;
  /** First and last line, 1-based. */
  lines: [number, number];
  /** Its comment in the code, in plain words; empty when it has none. */
  comment: string;
  exported: boolean;
  /** Its file changed since the index: the lines and links are those of the older version. */
  stale: boolean;
  members: CodeMember[];
}

export interface CodeComponent extends CodeEnds {
  /** `component:<container>/<package, module or folder>`, as in `buildC4`. */
  id: string;
  container: string;
  name: string;
  /** The comment of a Java package (`package-info.java`), else empty. */
  comment: string;
  files: string[];
  fileCount: number;
  unitCount: number;
}

export interface CodeLink {
  from: string;
  to: string;
  /** `calls`, `references`, `instantiates`, `implements`, `extends`, `imports`. */
  kinds: string[];
  /** How many places in the code make the link. */
  count: number;
}

/** The age of the index against the files on disk, by content. */
export interface CodeIndexAge {
  state: "current" | "stale";
  /** The commit the index was made from. */
  commit: string | null;
  changed: string[];
  added: string[];
  removed: string[];
}

export interface Code {
  schema: "krizaka.code/1";
  repo: string;
  index: CodeIndexAge;
  components: CodeComponent[];
  componentLinks: CodeLink[];
  units: CodeUnit[];
  links: CodeLink[];
}

export const CODE_SCHEMA: "krizaka.code/1";

/** The repository has no codegraph index, or one that cannot be read. */
export class CodeIndexError extends Error {}

/**
 * The levels under the containers of a checkout: its components, their classes, functions and types, and who uses whom, read from
 * its codegraph index (`.codegraph/codegraph.db`). Computed when called; writes nothing.
 * @throws {CodeIndexError}
 */
export function buildCode(repoPath: string): Code;

/** One component with its units and every link that touches one of them; undefined when the code has no such component. */
export function codeOfComponent(
  code: Code,
  id: string,
): { component: CodeComponent; units: CodeUnit[]; links: CodeLink[] } | undefined;
