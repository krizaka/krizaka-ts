# @krizaka/db

The database foundation of every Krizaka module (ADR-001). It has **no database
client**: you pass your own connection (`pg`'s `Client` or `PoolClient` fits as it is).

- **The shared types:** `Query`, `Connection`, `Connect`, `Clock`.
- **`transaction(connect, work)`:** `BEGIN … COMMIT`, or `ROLLBACK` when the work throws.
- **Module schemas** (`defineModule`): each module's tables live in a Postgres schema named after it. Its versions are frozen and checksummed.
- **`emitMigration`** writes a module version into **your own** migration sequence, followed by a marker in `public.krizaka_module_versions`.
- **`adoptMigration`** adopts tables you already have: markers only, no DDL.
- **`assertModules`**, at boot, refuses a database that lacks a version the code needs.
- **`migrate`** is a runner for products without one: an advisory lock, a history table, one transaction per step.
- **`krizaka-migrations check`** (a bin) fails on a duplicated number or a hole in your migration files, and after a deploy on a migration the database has not applied.
- **`@krizaka/db/testing`:** `createTestDatabase`, `endPool` (ends a pg pool and waits for its sockets, before the database is dropped), `assertEmbedded` (your drift test) and `assertUpgrade`.

```bash
pnpm add @krizaka/db
```

## A module declares its schema

```ts
import { defineModule } from "@krizaka/db";

export const auditSchema = defineModule({
  module: "audit",                 // also its Postgres schema, unless the product renames it (or the module sets `schema: "public"`, for tables that existed before and are adopted)
  tables: ["owner"],               // the product tables it references, by role, and only those
  migrations: [
    { version: 1, name: "entries", sql: (c) => `CREATE TABLE ${c.schema}.entry (id bigserial PRIMARY KEY, actor_id uuid REFERENCES ${c.tables.owner}(id) ON DELETE SET NULL);` },
  ],                               // 1, 2, 3… in order; a released version never changes
});
```

## A product embeds it in its own sequence

```ts
import { emitMigration } from "@krizaka/db";
import { auditSchema } from "@krizaka/audit";

const context = { tables: { owner: "accounts" } };
// drizzle-kit: `drizzle-kit generate --custom --name=audit_1`, then write this text into the generated file.
// Your own list: append { version: "0031_audit_1", sql: emitMigration(auditSchema, 1, context) }.
process.stdout.write(emitMigration(auditSchema, 1, context));
```

Commit what it prints. Never generate it at runtime: the database changes only through your reviewed sequence.

- **Upgrading a module** is a package bump. Your drift test then names the version to add. It compares the SQL text itself with what `emitMigration` writes today (whitespace and drizzle's `--> statement-breakpoint` aside), not only the marker, so an edited or deleted statement fails too. It also checks that a module comes after the modules it requires, within a file as across files:

  ```ts
  import { assertEmbedded } from "@krizaka/db/testing";
  test("every module version is embedded", () => assertEmbedded(readMigrationFiles(), [{ schema: auditSchema, context }]));
  ```

- **At boot**, after your migrations: `await assertModules(query, [{ schema: auditSchema, context }])`.
- **Tables that already exist** (copied from a package before `@krizaka/db`): embed `adoptMigration(auditSchema, 1, context)` once. It writes the markers, and nothing is rebuilt.

## One use case, one transaction

```ts
import { transaction } from "@krizaka/db";

await transaction(() => pool.connect(), async (tx) => {
  await coupons.redeem(tx, input);
  await audit.record(tx, entry);   // both commit, or neither
});
```

## The runner, for products without one

```ts
import { migrate } from "@krizaka/db";
await migrate(() => pool.connect(), migrations, { lockKey: 73191 }); // history table `schema_migrations (version text)`, by default
```

## The numbering of your sequence, and nothing pending after a deploy

`krizaka-migrations check <dir>` reads the `.sql` files of a migration folder and fails (exit 1) on two files with the same
number (two branches both took `0038`), on a hole in the numbering, or on a file without a number. Run it in lint:

```json
{ "scripts": { "lint:migrations": "krizaka-migrations check packages/db/drizzle" } }
```

With `--applied <file>` (or `-` for stdin), one key per line, it also fails on any migration of the folder the database has
not applied. Compared one by one, not by « the last one applied »: a migration merged with a number older than one already
applied is pending too. Run it after a deploy to dev, on the journal read from the database:

```bash
# drizzle-kit (the folder has meta/_journal.json): the key is the journal's `when`
psql "$DATABASE_URL" -Atc 'SELECT created_at FROM drizzle.__drizzle_migrations' | krizaka-migrations check packages/db/drizzle --applied -
# the `migrate` runner of this package (no journal file): the key is the file name without `.sql`
psql "$DATABASE_URL" -Atc 'SELECT version FROM schema_migrations' | krizaka-migrations check migrations --applied -
```

A sequence kept in code (`{ version: "0001_baseline", sql }`) uses the functions: `checkNumbering(versions)` returns the
findings, `pendingMigrations(entries, applied)` the migrations not applied (`journalEntries(json)` reads drizzle's journal).

## Tests on a real PostgreSQL

```ts
import { createTestDatabase } from "@krizaka/db/testing";

const db = await createTestDatabase({
  connect: async (database) => { const c = new pg.Client({ connectionString: urlOf(database) }); await c.connect(); return { query: (s, p) => c.query(s, p), release: () => c.end() }; },
  migrate: (connect) => migrate(connect, migrations, { lockKey: 1 }),
  prefix: "ak",
});
// … tests on db.name …
await db.drop();
```

- **No container and no network** beyond the server you point at (CI's service).
- **Errors** are `DbError`, with a stable `code` (`DB_MISSING_MODULES`, `DB_FROZEN_VERSION_CHANGED`, `DB_MODULE_ORDER`, `DB_UNSAFE_IDENTIFIER`, `DB_BAD_JOURNAL`…) and the items in `details`.
