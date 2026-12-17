---
"@krizaka/db": minor
---

`krizaka-migrations check <dir>`: a bin that fails on two migration files with the same number, a hole in the numbering or
a file without a number (in lint), and with `--applied <file|->` on any migration of the folder the database has not applied
(after a deploy; drizzle-kit's journal or the `migrate` runner's history). The same checks as functions: `checkNumbering`,
`pendingMigrations`, `journalEntries`; a new error code `DB_BAD_JOURNAL`.
