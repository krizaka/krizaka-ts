import crypto from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { can, createRoles, defineRoles, type RolesDeps, rolesMigration, type RolesQuery } from "../src";
import { serialQuery, transactionIn } from "./database";

/** The model of a shop: three roles, the permissions each holds, who may hand which role to whom — data, never `if (role === …)`. */
const SHOP = defineRoles({
  roles: ["owner", "manager", "staff"],
  permissions: {
    owner: ["bookings", "clients", "invoices", "agenda", "billing", "delete"],
    manager: ["bookings", "clients", "invoices", "agenda"],
    staff: ["bookings", "agenda"],
  },
  manages: { owner: ["owner", "manager", "staff"], manager: ["staff"], staff: [] },
});
type Permission = "bookings" | "clients" | "invoices" | "agenda" | "billing" | "delete";
const PERMISSIONS: Permission[] = ["bookings", "clients", "invoices", "agenda", "billing", "delete"];

describe("the permission table", () => {
  const expected: Record<string, Permission[]> = {
    owner: PERMISSIONS,
    manager: ["bookings", "clients", "invoices", "agenda"],
    staff: ["bookings", "agenda"],
  };
  it.each(Object.entries(expected))("%s holds exactly its permissions", (role, allowed) => {
    for (const p of PERMISSIONS) expect(can(SHOP, role as "owner", p), `${role} ${p}`).toBe(allowed.includes(p));
  });
  it("no role, no permission", () => {
    expect(can(SHOP, null, "bookings")).toBe(false);
    expect(can(SHOP, undefined, "bookings")).toBe(false);
  });
});

/** The roles of the shop over statements a test answers; the transaction runs the work on `transaction`'s statements. */
const rolesOver = (query: RolesQuery, transaction: RolesQuery = query) =>
  createRoles({
    query,
    transaction: (work) => work(transaction),
    model: SHOP,
    tokenPrefix: "ai",
    tokenHash: () => "h",
    inviteTtlHours: 1,
  });
const AT = new Date("2026-12-26T09:00:00Z");

/** Accepting an invitation, over statements that record where they ran: the lock and the order of every change of role. */
describe("accepting an invitation", () => {
  const recorded = (invitation: { role: string; email: string } | null, current: string | null) => {
    const outside: string[] = [];
    const inside: string[] = [];
    const tx: RolesQuery = async <T>(sql: string) => {
      inside.push(sql);
      if (sql.startsWith("UPDATE invitations"))
        return (invitation ? [{ scope_id: "s", invited_by: "o", ...invitation }] : []) as T[];
      if (sql.startsWith("SELECT role")) return (current ? [{ role: current }] : []) as T[];
      return [] as T[];
    };
    const query: RolesQuery = async <T>(sql: string) => {
      outside.push(sql);
      return [] as T[];
    };
    return { roles: rolesOver(query, tx), inside, outside };
  };
  const camille = { id: "c", email: " Camille@Test.example " };

  it("takes the invitation row, then the owner rows, then reads the role, all in one transaction", async () => {
    const { roles, inside, outside } = recorded({ role: "staff", email: "camille@test.example" }, null);
    expect(await roles.acceptInvitation("ai1.x", camille, AT)).toEqual({ scopeId: "s", role: "staff" });
    expect(outside).toEqual([]);
    expect(inside).toEqual([
      expect.stringMatching(/^UPDATE invitations SET used_at = \$2 WHERE .*used_at IS NULL.* RETURNING /),
      expect.stringMatching(/ORDER BY account_id FOR UPDATE$/),
      expect.stringMatching(/^SELECT role FROM memberships /),
      expect.stringMatching(/^INSERT INTO memberships /),
    ]);
  });

  it("never demotes: a person already higher keeps their role, and nothing is written", async () => {
    const { roles, inside } = recorded({ role: "staff", email: "camille@test.example" }, "owner");
    expect(await roles.acceptInvitation("ai1.x", camille, AT)).toEqual({ scopeId: "s", role: "owner" });
    expect(inside.filter((sql) => sql.startsWith("INSERT"))).toEqual([]);
  });

  it("a link already taken, revoked or expired is refused before any lock", async () => {
    const { roles, inside } = recorded(null, null);
    await expect(roles.acceptInvitation("ai1.x", camille, AT)).rejects.toMatchObject({ code: "INVITE_INVALID" });
    expect(inside).toHaveLength(1);
  });

  it("another account is refused inside the transaction, so its rollback leaves the link good", async () => {
    const { roles, inside, outside } = recorded({ role: "staff", email: "camille@test.example" }, null);
    await expect(roles.acceptInvitation("ai1.x", { id: "x", email: "other@test.example" }, AT)).rejects.toMatchObject({
      code: "INVITE_WRONG_ACCOUNT",
    });
    expect([outside.length, inside.length]).toEqual([0, 1]);
  });

  it("a revocation that finds the link taken first is refused, so the acceptance stands", async () => {
    const seen: string[] = [];
    const query: RolesQuery = async <T>(sql: string) => {
      seen.push(sql);
      if (sql.startsWith("SELECT role FROM memberships")) return [{ role: "owner" }] as T[];
      if (sql.startsWith("SELECT role FROM invitations")) return [{ role: "staff" }] as T[];
      return [] as T[]; // the conditional UPDATE: the invitation was used meanwhile
    };
    await expect(rolesOver(query).revokeInvitation("s", { id: "o" }, "i", AT)).rejects.toMatchObject({
      code: "INVITE_INVALID",
    });
    expect(seen.at(-1)).toMatch(
      /^UPDATE invitations SET used_at = \$2 WHERE id = \$1 AND used_at IS NULL RETURNING id$/,
    );
  });
});

/** The last owner, against an in-memory table that records every write: a refusal writes nothing. */
describe("the last owner", () => {
  const memory = (members: Record<string, string>) => {
    const writes: string[] = [];
    const query: RolesQuery = async <T>(sql: string, params: unknown[] = []) => {
      if (/^(UPDATE|DELETE)/.test(sql)) {
        writes.push(sql);
        return [] as T[];
      }
      if (sql.includes("AND role = $2")) {
        return Object.entries(members)
          .filter(([, role]) => role === params[1])
          .map(([account_id]) => ({ account_id })) as T[];
      }
      const role = members[String(params[1])];
      return (role ? [{ role }] : []) as T[];
    };
    const roles = rolesOver(query);
    return { roles, writes };
  };
  it("the last owner stays", async () => {
    const { roles, writes } = memory({ solo: "owner", other: "staff" });
    await expect(roles.setRole("s", { id: "solo" }, "solo", "manager")).rejects.toMatchObject({ code: "LAST_OWNER" });
    await expect(roles.remove("s", { id: "solo" }, "solo")).rejects.toMatchObject({ code: "LAST_OWNER" });
    expect(writes).toEqual([]);
  });
  it("locks the owner rows, in a stable order, before it counts them", async () => {
    const seen: string[] = [];
    const query: RolesQuery = async <T>(sql: string) => {
      seen.push(sql);
      return [{ role: "owner", account_id: "a" }] as T[];
    };
    const roles = rolesOver(query);
    await expect(roles.remove("s", { id: "a" }, "a")).rejects.toMatchObject({ code: "LAST_OWNER" });
    expect(seen[0]).toMatch(/FOR UPDATE/);
    expect(seen[0]).toMatch(/ORDER BY account_id/);
  });
});

/** Memberships and invitations against a real PostgreSQL (CI's service; locally ORGANIZE_DB_IT=1 DATABASE_URL=…), in a schema of its own. */
const enabled = process.env.ORGANIZE_DB_IT === "1" && !!process.env.DATABASE_URL;
const NOW = new Date("2026-10-22T12:00:00Z");
const hash = (t: string) => crypto.createHash("sha256").update(`i:${t}`).digest("hex");

/** A point where a request stops until the test lets it go on. */
function stop() {
  const ends: { reach?: () => void; release?: () => void } = {};
  const reached = new Promise<void>((resolve) => {
    ends.reach = resolve;
  });
  const released = new Promise<void>((resolve) => {
    ends.release = resolve;
  });
  return { reached, released, reach: () => ends.reach?.(), release: () => ends.release?.() };
}
/**
 * The statements of one connection and its transaction, run there too. With `holdAfter`, a statement that matches stops right after
 * it ran (the first one only), until `hold.release()`.
 */
function onConnection(connection: pg.Client, holdAfter?: RegExp) {
  const run: RolesQuery = async (sql, params) => (await connection.query(sql, params)).rows as never;
  const hold = stop();
  let holding = holdAfter;
  const statement: RolesQuery = async (sql, params) => {
    const rows = await run(sql, params);
    if (holding?.test(sql)) {
      holding = undefined;
      hold.reach();
      await hold.released;
    }
    return rows as never;
  };
  const rollback = () => run("ROLLBACK").catch(() => undefined); // the work's error is the one thrown
  const transaction = async <T>(work: (q: RolesQuery) => Promise<T>): Promise<T> => {
    await run("BEGIN");
    const result = await work(statement).catch(async (error: unknown) => {
      await rollback();
      throw error;
    });
    await run("COMMIT");
    return result;
  };
  return { run, statement, transaction, hold };
}
const later = (ms: number) => new Promise<"later">((resolve) => setTimeout(resolve, ms, "later"));

describe.runIf(enabled)("roles on PostgreSQL", () => {
  const schemaName = `rol_${Math.random().toString(36).slice(2, 10)}`;
  let client: pg.Client;
  let query: RolesQuery;
  const shopRoles = (run: RolesQuery, transaction: RolesDeps<string, string>["transaction"]) =>
    createRoles({ query: run, transaction, model: SHOP, tokenPrefix: "ai", tokenHash: hash, inviteTtlHours: 72 });
  type ShopRoles = ReturnType<typeof shopRoles>;
  const roles = () =>
    shopRoles(
      (s, p) => query(s, p),
      transactionIn(() => schemaName),
    );

  const opened: pg.Client[] = [];
  /** One request of the product on a connection of its own, whose backend is known; see `onConnection` for `holdAfter`. */
  const request = async (holdAfter?: RegExp) => {
    const connection = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await connection.connect();
    opened.push(connection);
    await connection.query(`SET search_path TO ${schemaName}`);
    const pid = (await connection.query<{ pid: number }>("SELECT pg_backend_pid() AS pid")).rows[0]!.pid;
    const { run, statement, transaction, hold } = onConnection(connection, holdAfter);
    return { pid, run, hold, roles: shopRoles(statement, transaction) };
  };
  type Request = Awaited<ReturnType<typeof request>>;
  /** Whether the request of backend `pid` comes to wait on a lock another transaction holds, or ends first (bounded). */
  const waitsOrEnds = async (pid: number, work: Promise<unknown>): Promise<"waits" | "ends"> => {
    const ended = work.then(
      () => "ends" as const,
      () => "ends" as const,
    );
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const [row] = await query<{ waits: boolean }>("SELECT cardinality(pg_blocking_pids($1)) > 0 AS waits", [pid]);
      if (row?.waits) return "waits";
      if ((await Promise.race([ended, later(10)])) === "ends") return "ends";
    }
    throw new Error(`the request of backend ${pid} neither waited on a lock nor ended`);
  };
  /** `held` runs up to its first statement on the invitations and stops; `other` runs until it waits on a lock or ends; then `held` goes on. */
  const interleaved = async <A, B>(
    held: Request,
    first: (r: ShopRoles) => Promise<A>,
    other: Request,
    second: (r: ShopRoles) => Promise<B>,
  ) => {
    const a = first(held.roles);
    await Promise.race([held.hold.reached, a.catch(() => undefined)]);
    const b = second(other.roles);
    await waitsOrEnds(other.pid, b);
    held.hold.release();
    return Promise.allSettled([a, b]);
  };
  const account = async (label = "a") => {
    const email = `${label}-${Math.random().toString(36).slice(2)}@test.example`;
    return {
      id: (await query<{ id: string }>("INSERT INTO accounts (email) VALUES ($1) RETURNING id", [email]))[0]!.id,
      email,
    };
  };
  const shop = async () => (await query<{ id: string }>("INSERT INTO shops (name) VALUES ('S') RETURNING id"))[0]!.id;

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query(`CREATE SCHEMA ${schemaName}; SET search_path TO ${schemaName}`);
    query = serialQuery(() => client);
    await client.query(
      "CREATE TABLE accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL, name text)",
    );
    await client.query("CREATE TABLE shops (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL)");
    await client.query(rolesMigration(SHOP.roles, { scopeTable: "shops" }));
    await client.query(rolesMigration(SHOP.roles, { scopeTable: "shops" })); // twice: safe
  });
  afterAll(async () => {
    await Promise.all(opened.map((c) => c.end()));
    await client.query(`DROP SCHEMA ${schemaName} CASCADE`);
    await client.end();
  });

  it("authorizes by the permission table, per scope: a role in one shop says nothing of another", async () => {
    const [s1, s2] = [await shop(), await shop()];
    const [owner, staff, stranger] = [await account("o"), await account("s"), await account("x")];
    await roles().grant(s1, owner.id, "owner", null, NOW);
    await roles().grant(s1, staff.id, "staff", owner.id, NOW);
    await roles().grant(s2, staff.id, "manager", owner.id, NOW); // one person, two shops, a role in each
    expect(await roles().authorize(staff.id, s1, "bookings")).toBe("staff");
    await expect(roles().authorize(staff.id, s1, "invoices")).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    expect(await roles().authorize(staff.id, s2, "invoices")).toBe("manager");
    await expect(roles().authorize(stranger.id, s1, "bookings")).rejects.toMatchObject({
      code: "NOT_A_MEMBER",
      status: 404,
    });
    expect(await roles().scopesOf(staff.id)).toEqual([
      { scopeId: s1, role: "staff" },
      { scopeId: s2, role: "manager" },
    ]);
    await expect(roles().grant(s1, stranger.id, "admin", null, NOW)).rejects.toMatchObject({ code: "UNKNOWN_ROLE" });
    expect((await roles().members(s1)).map((m) => [m.email, m.role])).toEqual([
      [owner.email, "owner"],
      [staff.email, "staff"],
    ]);
  });

  it("invites by e-mail with a role the inviter manages; the link works once, for that address only, and expires", async () => {
    const s = await shop();
    const [owner, manager, camille] = [await account("o"), await account("m"), await account("camille")];
    await roles().grant(s, owner.id, "owner", null, NOW);
    await roles().grant(s, manager.id, "manager", owner.id, NOW);
    await expect(roles().invite(s, manager, { email: camille.email, role: "manager" }, NOW)).rejects.toMatchObject({
      code: "ROLE_NOT_ALLOWED",
    });
    const { token, invitation } = await roles().invite(
      s,
      manager,
      { email: ` ${camille.email.toUpperCase()} `, role: "staff" },
      NOW,
    );
    expect(token).toMatch(/^ai1\./);
    expect(JSON.stringify(await roles().pendingInvitations(s, NOW))).not.toContain(token);
    expect((await roles().pendingInvitations(s, NOW)).map((i) => [i.email, i.role])).toEqual([
      [camille.email, "staff"],
    ]);
    const other = await account("other");
    await expect(roles().acceptInvitation(token, other, NOW)).rejects.toMatchObject({ code: "INVITE_WRONG_ACCOUNT" });
    expect(await roles().acceptInvitation(token, camille, NOW)).toEqual({ scopeId: s, role: "staff" });
    expect(await roles().roleOf(camille.id, s)).toBe("staff");
    await expect(roles().acceptInvitation(token, camille, NOW)).rejects.toMatchObject({ code: "INVITE_INVALID" });
    const again = await roles().invite(s, owner, { email: camille.email, role: "manager" }, NOW);
    await expect(
      roles().acceptInvitation(again.token, camille, new Date(NOW.getTime() + 73 * 3600_000)),
    ).rejects.toMatchObject({ code: "INVITE_INVALID" });
    expect(invitation.expiresAt.getTime() - NOW.getTime()).toBe(72 * 3600_000);
  });

  it("a new invitation replaces the pending one for the address; one can be revoked; an invitation never demotes", async () => {
    const s = await shop();
    const [owner, member] = [await account("o"), await account("m")];
    await roles().grant(s, owner.id, "owner", null, NOW);
    await roles().grant(s, member.id, "manager", owner.id, NOW);
    const first = await roles().invite(s, owner, { email: member.email, role: "staff" }, NOW);
    const second = await roles().invite(s, owner, { email: member.email, role: "staff" }, NOW);
    expect(await roles().pendingInvitations(s, NOW)).toHaveLength(1);
    await expect(roles().acceptInvitation(first.token, member, NOW)).rejects.toMatchObject({ code: "INVITE_INVALID" });
    expect(await roles().acceptInvitation(second.token, member, NOW)).toEqual({ scopeId: s, role: "manager" }); // stays manager
    const third = await roles().invite(s, owner, { email: `z-${member.email}`, role: "staff" }, NOW);
    await roles().revokeInvitation(s, owner, third.invitation.id, NOW);
    expect(await roles().pendingInvitations(s, NOW)).toEqual([]);
  });

  it("changes and removes roles within what the actor manages — and the last owner can never go", async () => {
    const s = await shop();
    const [owner, manager, staff] = [await account("o"), await account("m"), await account("s")];
    await roles().grant(s, owner.id, "owner", null, NOW);
    await roles().grant(s, manager.id, "manager", owner.id, NOW);
    await roles().grant(s, staff.id, "staff", owner.id, NOW);
    await expect(roles().setRole(s, manager, staff.id, "manager")).rejects.toMatchObject({ code: "ROLE_NOT_ALLOWED" });
    await expect(roles().setRole(s, manager, owner.id, "staff")).rejects.toMatchObject({ code: "ROLE_NOT_ALLOWED" });
    await roles().setRole(s, owner, staff.id, "manager");
    expect(await roles().roleOf(staff.id, s)).toBe("manager");
    await expect(roles().setRole(s, owner, owner.id, "manager")).rejects.toMatchObject({ code: "LAST_OWNER" });
    await expect(roles().remove(s, owner, owner.id)).rejects.toMatchObject({ code: "LAST_OWNER" });
    await roles().setRole(s, owner, manager.id, "owner");
    await roles().remove(s, owner, owner.id); // two owners: one may leave
    expect(await roles().roleOf(owner.id, s)).toBeNull();
    await roles().remove(s, staff, staff.id); // anyone may leave
    expect((await roles().members(s)).map((m) => m.role)).toEqual(["owner"]);
  });

  /** A shop with its owner and an invitation as `staff` sent to a new person. */
  const invited = async () => {
    const s = await shop();
    const [owner, person] = [await account("o"), await account("p")];
    await roles().grant(s, owner.id, "owner", null, NOW);
    const sent = await roles().invite(s, owner, { email: person.email, role: "staff" }, NOW);
    return { s, owner, person, ...sent };
  };

  it("a person made owner while they accept an invitation as staff stays owner", async () => {
    const { s, owner, person, token } = await invited();
    // Another request makes the person owner: it holds the owner rows, as every change of role does, until it commits.
    const other = await request();
    await other.run("BEGIN");
    await other.run(
      "SELECT account_id FROM memberships WHERE scope_id = $1 AND role = 'owner' ORDER BY account_id FOR UPDATE",
      [s],
    );
    await other.roles.grant(s, person.id, "owner", owner.id, NOW);
    const accepting = await request();
    const accepted = accepting.roles.acceptInvitation(token, person, NOW);
    expect(await waitsOrEnds(accepting.pid, accepted)).toBe("waits");
    await other.run("COMMIT");
    expect(await accepted).toEqual({ scopeId: s, role: "owner" });
    expect(await roles().roleOf(person.id, s)).toBe("owner");
    expect((await roles().members(s)).map((m) => m.role)).toEqual(["owner", "owner"]);
  });

  it("an invitation revoked while it is accepted: the person is in with it used, or refused, never in with it revoked", async () => {
    const { s, owner, person, token, invitation } = await invited();
    const [accepted, revoked] = await interleaved(
      await request(/invitations/),
      (r) => r.acceptInvitation(token, person, NOW),
      await request(),
      (r) => r.revokeInvitation(s, owner, invitation.id, NOW),
    );
    expect(accepted).toEqual({ status: "fulfilled", value: { scopeId: s, role: "staff" } });
    expect(revoked).toMatchObject({ status: "rejected", reason: { code: "INVITE_INVALID" } });
    expect(await roles().roleOf(person.id, s)).toBe("staff");
    // Revoked first: the link opens nothing.
    const late = await account("late");
    const closed = await roles().invite(s, owner, { email: late.email, role: "staff" }, NOW);
    await roles().revokeInvitation(s, owner, closed.invitation.id, NOW);
    await expect(roles().acceptInvitation(closed.token, late, NOW)).rejects.toMatchObject({ code: "INVITE_INVALID" });
    expect(await roles().roleOf(late.id, s)).toBeNull();
    expect(await roles().pendingInvitations(s, NOW)).toEqual([]);
  });

  it("when the write of the membership fails, the invitation can still be used", async () => {
    const s = await shop();
    const owner = await account("o");
    await roles().grant(s, owner.id, "owner", null, NOW);
    const email = `gone-${Math.random().toString(36).slice(2)}@test.example`;
    const { token } = await roles().invite(s, owner, { email, role: "staff" }, NOW);
    // No account behind the id (deleted meanwhile): the membership's foreign key refuses the write.
    await expect(roles().acceptInvitation(token, { id: crypto.randomUUID(), email }, NOW)).rejects.toMatchObject({
      code: "23503",
    });
    const [created] = await query<{ id: string }>("INSERT INTO accounts (email) VALUES ($1) RETURNING id", [email]);
    const person = { id: created!.id, email };
    expect(await roles().acceptInvitation(token, person, NOW)).toEqual({ scopeId: s, role: "staff" });
    expect(await roles().roleOf(person.id, s)).toBe("staff");
  });

  it("the same link accepted twice at once: one succeeds, the other is refused", async () => {
    const { s, owner, person, token } = await invited();
    const accept = (r: ShopRoles) => r.acceptInvitation(token, person, NOW);
    const [first, second] = await interleaved(await request(/invitations/), accept, await request(), accept);
    expect(first).toEqual({ status: "fulfilled", value: { scopeId: s, role: "staff" } });
    expect(second).toMatchObject({ status: "rejected", reason: { code: "INVITE_INVALID" } });
    expect(await roles().roleOf(person.id, s)).toBe("staff");
    expect(await roles().roleOf(owner.id, s)).toBe("owner");
  });
});
