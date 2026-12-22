import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createRoles, defineRoles, rolesMigration, type RolesQuery } from "../src";
import { transactionIn } from "./database";

const TEAM = defineRoles({
  roles: ["owner", "staff"],
  permissions: { owner: ["all"], staff: [] },
  manages: { owner: ["owner", "staff"], staff: [] },
});
const enabled = process.env.ORGANIZE_DB_IT === "1" && !!process.env.DATABASE_URL;
const NOW = new Date("2026-10-22T12:00:00Z");

describe.runIf(enabled)("roles: two requests at once", () => {
  const schemaName = `rolc_${Math.random().toString(36).slice(2, 10)}`;
  let client: pg.Client;
  const query: RolesQuery = async (sql, params) => (await client.query(sql, params)).rows as never;
  const roles = () =>
    createRoles({
      query,
      transaction: transactionIn(() => schemaName),
      model: TEAM,
      tokenPrefix: "ai",
      tokenHash: (t) => t,
      inviteTtlHours: 1,
    });
  const account = async () =>
    (
      await query<{ id: string }>("INSERT INTO accounts (email) VALUES ($1) RETURNING id", [
        `c-${Math.random().toString(36).slice(2)}@test.example`,
      ])
    )[0]!.id;

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query(`CREATE SCHEMA ${schemaName}; SET search_path TO ${schemaName}`);
    await client.query(
      "CREATE TABLE accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL, name text)",
    );
    await client.query("CREATE TABLE teams (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL)");
    await client.query(rolesMigration(TEAM.roles, { scopeTable: "teams" }));
  });
  afterAll(async () => {
    await client.query(`DROP SCHEMA ${schemaName} CASCADE`);
    await client.end();
  });

  const twoOwners = async () => {
    const team = (await query<{ id: string }>("INSERT INTO teams (name) VALUES ('T') RETURNING id"))[0]!.id;
    const [a, b] = [await account(), await account()];
    await roles().grant(team, a, "owner", null, NOW);
    await roles().grant(team, b, "owner", null, NOW);
    return { team, a, b };
  };
  const owners = async (team: string) =>
    (await query("SELECT 1 FROM memberships WHERE scope_id = $1 AND role = 'owner'", [team])).length;

  it("two owners leaving at once leave one", async () => {
    for (const how of ["demote", "remove"] as const) {
      const { team, a, b } = await twoOwners();
      const leave = (actor: string, target: string) =>
        how === "demote"
          ? roles().setRole(team, { id: actor }, target, "staff")
          : roles().remove(team, { id: actor }, target);
      const results = await Promise.allSettled([leave(a, b), leave(b, a)]);
      expect(
        results.filter((r) => r.status === "fulfilled"),
        how,
      ).toHaveLength(1);
      expect(await owners(team), how).toBe(1);
    }
  });
});
