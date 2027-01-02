# @krizaka/db

## 2.3.0

No changes in this release.

## 2.2.0

No changes in this release.

## 2.1.0

No changes in this release.

## 2.0.0

### Major Changes

- 26cbfc9: One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
  The jump of the number asks nothing of your code: this change alters no export.
  
  - A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
  - A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
  - A breaking change in one package is a major of all of them.

## 0.4.0

### Minor Changes

- dab0eff: `krizaka-migrations check <dir>`: a bin that fails on two migration files with the same number, a hole in the numbering or
  a file without a number (in lint), and with `--applied <file|->` on any migration of the folder the database has not applied
  (after a deploy; drizzle-kit's journal or the `migrate` runner's history). The same checks as functions: `checkNumbering`,
  `pendingMigrations`, `journalEntries`; a new error code `DB_BAD_JOURNAL`.

## 0.3.1

### Patch Changes

- ce40b60: Two packages migrating at the same moment no longer race on the marker table (#241): the emitted SQL and `migrate`'s history table take a fixed transaction-scoped advisory lock before `CREATE TABLE IF NOT EXISTS` (not atomic in PostgreSQL, 23505 on `pg_type`). The test runs eight concurrent migrations on a fresh database.

## 0.3.0

### Minor Changes

- 0d19b64: `@krizaka/db/testing` has `endPool(pool)`: it ends a `pg` pool and waits until the sockets are really closed, so a `DROP DATABASE … WITH (FORCE)` right after no longer kills a live backend (57P01, the flake of akinaza#518 and yomizaka's integration tests). Without it, the helper had to be copied in each product.

## 0.2.0

### Minor Changes

- 273c554: `defineModule` takes a default Postgres `schema` (`public` for tables that existed before the module schemas, adopted and never moved), and `Query` takes a mutable `unknown[]` of parameters, so an adapter typed the way `pg` types it is accepted as is (#51).

## 0.1.0

### Minor Changes

- bde5c73: First release: the database foundation of the Krizaka modules (ADR-001). Shared `Query`/`Connection`/`Clock` types, `transaction`, frozen and checksummed module schemas (`defineModule`) embedded in the product's own migration sequence (`emitMigration`, `adoptMigration`) with a boot check (`assertModules`), a runner for products without one (`migrate`), and `@krizaka/db/testing` (`createTestDatabase`, `assertEmbedded`, `assertUpgrade`).
