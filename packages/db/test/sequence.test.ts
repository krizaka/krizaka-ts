import { describe, expect, it } from "vitest";

import { checkNumbering, DB_CODE, DbError, journalEntries, pendingMigrations, SEQUENCE_PROBLEM } from "../src";

describe("checkNumbering", () => {
  it("accepts a sequence numbered once each, without a hole", () => {
    expect(checkNumbering(["0000_baseline.sql", "0001_shop.sql", "0002_invoices.sql"])).toEqual([]);
  });

  it("names two migrations that took the same number (two branches merged)", () => {
    expect(checkNumbering(["0037_shop", "0038_invoices", "0038_payments", "0039_refunds"])).toEqual([
      { problem: SEQUENCE_PROBLEM.duplicate, number: "0038", names: ["0038_invoices", "0038_payments"] },
    ]);
  });

  it("names every number missing between the first and the last", () => {
    expect(checkNumbering(["0001_baseline", "0002_shop", "0005_refunds"])).toEqual([
      { problem: SEQUENCE_PROBLEM.gap, number: "0003", names: [] },
      { problem: SEQUENCE_PROBLEM.gap, number: "0004", names: [] },
    ]);
  });

  it("names a migration without a leading number", () => {
    expect(checkNumbering(["0001_baseline", "hotfix"])).toEqual([
      { problem: SEQUENCE_PROBLEM.unnumbered, number: "", names: ["hotfix"] },
    ]);
  });

  it("reads the order of numbers, not of names", () => {
    expect(checkNumbering(["0002_b", "0000_a", "0001_c"])).toEqual([]);
  });
});

describe("pendingMigrations", () => {
  it("lists what the sequence holds and the database never applied, in order", () => {
    const entries = [
      { name: "0001_a", key: "0001_a" },
      { name: "0002_b", key: "0002_b" },
      { name: "0003_c", key: "0003_c" },
    ];
    expect(pendingMigrations(entries, ["0001_a", "0003_c"]).map((e) => e.name)).toEqual(["0002_b"]);
  });

  it("is empty when every migration is applied, whatever else the journal holds", () => {
    expect(pendingMigrations([{ name: "0001_a", key: "0001_a" }], ["0001_a", "0000_old"])).toEqual([]);
  });
});

describe("journalEntries", () => {
  it("keys each drizzle entry by its `when`, the value drizzle writes in created_at", () => {
    const journal = { entries: [{ idx: 0, when: 1793495125693, tag: "0000_baseline" }] };
    expect(journalEntries(journal)).toEqual([{ name: "0000_baseline", key: "1793495125693" }]);
  });

  it("refuses a journal of another shape with DB_BAD_JOURNAL", () => {
    expect(() => journalEntries({ entries: [{ tag: "0000_baseline" }] })).toThrow(DbError);
    expect(() => journalEntries([])).toThrow(expect.objectContaining({ code: DB_CODE.badJournal }));
  });
});
