#!/usr/bin/env node
// Checks a migration folder: each number once and no hole (in lint), and with --applied every migration applied (after a deploy).
//   krizaka-migrations check drizzle
//   psql "$DATABASE_URL" -Atc 'SELECT created_at FROM drizzle.__drizzle_migrations' | krizaka-migrations check drizzle --applied -
import { runMigrationsCheck } from "../dist/sequence-cli.js";

async function stdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

process.exitCode = await runMigrationsCheck(process.argv.slice(2), { print: (line) => console.log(line), stdin });
