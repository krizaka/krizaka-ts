import { emitMigration } from "@krizaka/db";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { dbOptInStore, JOINED } from "../src";
import { optInSchema } from "../src/schema";
import { optInStoreContract } from "../src/testkit";

/** The store against a real PostgreSQL (CI's service; locally ORGANIZE_DB_IT=1 DATABASE_URL=…), in a schema of its own. */
const enabled = process.env.ORGANIZE_DB_IT === "1" && !!process.env.DATABASE_URL;
const schema = `oi_${Math.random().toString(36).slice(2, 10)}`;

describe.runIf(enabled)("opt-in: PostgreSQL", () => {
  let pool: pg.Pool;
  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    await pool.query(emitMigration(optInSchema, 1, { tables: {}, schema }));
  });
  afterAll(async () => {
    await pool.query(`DROP SCHEMA ${schema} CASCADE`);
    await pool.end();
  });

  optInStoreContract("pg", async () => {
    await pool.query(`TRUNCATE ${schema}.members, ${schema}.departures, ${schema}.requests`);
    return dbOptInStore(() => pool.connect(), { schema });
  });

  it("gives the last free place once, when ten open connections ask together, list after list", async () => {
    const store = dbOptInStore(() => pool.connect(), { schema });
    const open = await Promise.all(Array.from({ length: 10 }, () => pool.connect()));
    for (const client of open) client.release();
    for (const list of ["r1", "r2", "r3", "r4", "r5"]) {
      const rush = open.map((_, i) =>
        store.join(
          { list, email: `p${i}@example.com`, locale: "fr", source: "home", consentedAt: new Date(0) },
          { max: 1, askedAt: new Date(0), marks: [] },
        ),
      );
      expect((await Promise.all(rush)).filter((result) => result === JOINED.added)).toHaveLength(1);
    }
  });

  it("keeps one row per person and list, with its first date and source, when they confirm again", async () => {
    const store = dbOptInStore(() => pool.connect(), { schema });
    const first = {
      list: "again",
      email: "ana@example.com",
      locale: "fr",
      source: "home",
      consentedAt: new Date(0),
    } as const;
    const terms = { max: 9, askedAt: new Date(0), marks: [] };
    await store.join(first, terms);
    await store.join({ ...first, locale: "en", source: "linkedin", consentedAt: new Date(1) }, terms);
    await store.join({ ...first, list: "apart", source: "linkedin" }, terms);
    const { rows } = await pool.query(
      `SELECT list, locale, source, consented_at FROM ${schema}.members WHERE list IN ('again', 'apart') ORDER BY list`,
    );
    expect(rows).toEqual([
      { list: "again", locale: "en", source: "home", consented_at: new Date(0) },
      { list: "apart", locale: "fr", source: "linkedin", consented_at: new Date(0) },
    ]);
  });
});
