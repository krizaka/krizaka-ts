import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

import { DbError } from "./port";
import {
  checkNumbering,
  journalEntries,
  type MigrationEntry,
  migrationName,
  pendingMigrations,
  SEQUENCE_PROBLEM,
  type SequenceFinding,
} from "./sequence";

/**
 * `krizaka-migrations check <dir> [--applied <file|->]`: the numbering of a migration folder in lint, and with `--applied`
 * (the journal read from the database after a deploy, one key per line) every migration of the folder applied.
 * Exit 0 when sound, 1 on a finding, 2 on a wrong call.
 */

export const USAGE = "usage: krizaka-migrations check <migrations dir> [--applied <file, or - for stdin>]";

/** Where the check writes and reads, passed in so a test sees both. */
export interface CheckIo {
  print(line: string): void;
  stdin(): Promise<string>;
}

const EXIT = { ok: 0, finding: 1, usage: 2 } as const;
const PREFIX = "krizaka-migrations:";
const JOURNAL = join("meta", "_journal.json");

class UsageError extends Error {}

function describe(finding: SequenceFinding): string {
  switch (finding.problem) {
    case SEQUENCE_PROBLEM.duplicate:
      return `${finding.number} is taken by ${finding.names.join(", ")}`;
    case SEQUENCE_PROBLEM.gap:
      return `${finding.number} is missing`;
    case SEQUENCE_PROBLEM.unnumbered:
      return `${finding.names.join(", ")} has no number`;
    default: {
      const never: never = finding.problem;
      return never;
    }
  }
}

const isFolder = (path: string) =>
  stat(path).then(
    (s) => s.isDirectory(),
    () => false,
  );
const isFile = (path: string) =>
  stat(path).then(
    (s) => s.isFile(),
    () => false,
  );

async function parseArgs(args: readonly string[]): Promise<{ dir: string; applied: string | null }> {
  const [command, dir, ...rest] = args;
  if (command !== "check" || dir === undefined || dir.startsWith("--")) throw new UsageError(USAGE);
  if (!(await isFolder(dir))) throw new UsageError(`${dir} is not a folder\n${USAGE}`);
  if (rest.length === 0) return { dir, applied: null };
  const [flag, applied] = rest;
  if (flag !== "--applied" || applied === undefined || rest.length > 2) throw new UsageError(USAGE);
  return { dir, applied };
}

/** The folder's sequence: drizzle-kit's journal when there is one (keyed by `when`), else the `.sql` files by name. */
async function sequenceOf(dir: string, files: readonly string[]): Promise<MigrationEntry[]> {
  const journal = join(dir, JOURNAL);
  if (await isFile(journal)) return journalEntries(JSON.parse(await readFile(journal, "utf8")));
  return files.map(migrationName).map((name) => ({ name, key: name }));
}

async function readApplied(source: string, io: CheckIo): Promise<string[]> {
  const text = source === "-" ? await io.stdin() : await readFile(source, "utf8");
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

async function check(args: readonly string[], io: CheckIo): Promise<number> {
  const { dir, applied } = await parseArgs(args);
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort((a, b) => a.localeCompare(b));
  const findings = checkNumbering(files).map(describe);
  let summary = `${files.length} migrations, numbering ok`;
  if (applied !== null) {
    const pending = pendingMigrations(await sequenceOf(dir, files), await readApplied(applied, io));
    if (pending.length > 0) findings.push(`pending: ${pending.map((e) => e.name).join(", ")}`);
    summary += ", none pending";
  }
  for (const finding of findings) io.print(`${PREFIX} ${finding}`);
  if (findings.length > 0) return EXIT.finding;
  io.print(`${PREFIX} ${summary}`);
  return EXIT.ok;
}

/**
 * Runs `krizaka-migrations` on its arguments.
 * @param args the arguments after the program's name
 * @param io where to print, and stdin for `--applied -`
 * @returns the exit code: 0 sound, 1 a finding, 2 a wrong call (or a journal that is not drizzle's)
 */
export async function runMigrationsCheck(args: readonly string[], io: CheckIo): Promise<number> {
  try {
    return await check(args, io);
  } catch (error) {
    if (!(error instanceof UsageError || error instanceof DbError || error instanceof SyntaxError)) throw error;
    io.print(`${PREFIX} ${error.message}`);
    return EXIT.usage;
  }
}
