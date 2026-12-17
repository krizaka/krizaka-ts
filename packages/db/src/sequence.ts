import { DB_CODE, DbError } from "./port";

/**
 * The checks of a product's numbered migration sequence (`0038_invoices.sql`…): every number taken once, no hole, and,
 * after a deploy, nothing in the sequence the database has not applied. Pure: the caller reads the files and the journal.
 */

/** What can be wrong with a sequence's numbering. */
export const SEQUENCE_PROBLEM = {
  /** Two migrations took the same number (two branches merged). */
  duplicate: "duplicate",
  /** A number between the first and the last is taken by no migration. */
  gap: "gap",
  /** A migration's name does not start with its number. */
  unnumbered: "unnumbered",
} as const;
export type SequenceProblem = (typeof SEQUENCE_PROBLEM)[keyof typeof SEQUENCE_PROBLEM];

/** One problem of the numbering: the number it concerns (as the files write it; empty for `unnumbered`) and the names. */
export interface SequenceFinding {
  problem: SequenceProblem;
  number: string;
  names: string[];
}

/** One migration as the database's journal knows it: its name, and the key the journal stores for it. */
export interface MigrationEntry {
  name: string;
  key: string;
}

const LEADING_DIGITS = /^\d+/;

/** A migration's name: its file name without `.sql`. */
export const migrationName = (file: string): string => file.replace(/\.sql$/, "");

function byNumber(names: readonly string[]): { numbered: Map<number, string[]>; unnumbered: string[]; width: number } {
  const numbered = new Map<number, string[]>();
  const unnumbered: string[] = [];
  let width = 0;
  for (const name of names.map(migrationName)) {
    const digits = LEADING_DIGITS.exec(name)?.[0];
    if (digits === undefined) {
      unnumbered.push(name);
      continue;
    }
    width = Math.max(width, digits.length);
    const n = Number(digits);
    numbered.set(n, [...(numbered.get(n) ?? []), name]);
  }
  return { numbered, unnumbered, width };
}

/**
 * Checks the numbering of a migration sequence: each number once, no hole between the first and the last, a number on
 * every name. Names may keep their `.sql`.
 * @param names the migrations' file names (or versions), in any order
 * @returns the findings, by number; empty when the numbering is sound
 */
export function checkNumbering(names: readonly string[]): SequenceFinding[] {
  const { numbered, unnumbered, width } = byNumber(names);
  const pad = (n: number) => String(n).padStart(width, "0");
  const numbers = [...numbered.keys()].sort((a, b) => a - b);
  const findings: SequenceFinding[] = [];
  const first = numbers[0];
  const last = numbers.at(-1);
  if (first !== undefined && last !== undefined) {
    for (let n = first; n <= last; n++) {
      const taken = numbered.get(n) ?? [];
      if (taken.length === 0) findings.push({ problem: SEQUENCE_PROBLEM.gap, number: pad(n), names: [] });
      if (taken.length > 1)
        findings.push({
          problem: SEQUENCE_PROBLEM.duplicate,
          number: pad(n),
          names: [...taken].sort((a, b) => a.localeCompare(b)),
        });
    }
  }
  for (const name of unnumbered) findings.push({ problem: SEQUENCE_PROBLEM.unnumbered, number: "", names: [name] });
  return findings;
}

/**
 * The migrations of the sequence the database has not applied: compared by key, not by « the last one applied », so a
 * migration merged with an older number than one already applied is pending too (a runner that goes by the last one
 * skips it for ever).
 * @param entries the sequence, in order
 * @param applied the keys the database's journal holds
 * @returns the pending entries, in the sequence's order
 */
export function pendingMigrations(entries: readonly MigrationEntry[], applied: readonly string[]): MigrationEntry[] {
  const done = new Set(applied);
  return entries.filter((e) => !done.has(e.key));
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Reads drizzle-kit's `meta/_journal.json`: each entry is keyed by its `when`, the value drizzle's migrator writes in
 * `drizzle.__drizzle_migrations.created_at`.
 * @param journal the parsed JSON
 * @returns the entries, in the journal's order
 * @throws `DB_BAD_JOURNAL` when it is not a drizzle journal (an entry without a `tag` and a numeric `when`)
 */
export function journalEntries(journal: unknown): MigrationEntry[] {
  const entries = isRecord(journal) ? journal.entries : undefined;
  if (!Array.isArray(entries)) throw new DbError(DB_CODE.badJournal, ["no `entries` list"]);
  return entries.map((entry: unknown, i) => {
    if (!isRecord(entry) || typeof entry.tag !== "string" || typeof entry.when !== "number")
      throw new DbError(DB_CODE.badJournal, [`entry ${i} needs a tag and a numeric when`]);
    return { name: entry.tag, key: String(entry.when) };
  });
}
