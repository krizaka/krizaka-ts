import { emitMigration } from "@krizaka/db";
import { describe, expect, it } from "vitest";

import { createOptIn, isMailable, memoryOptInStore, OTHER_SOURCE } from "../src";
import { optInSchema } from "../src/schema";
import { optInStoreContract } from "../src/testkit";

const SECRET = "a-test-secret-of-at-least-32-characters";
const START = Date.parse("2027-01-02T12:00:00.000Z");
const HOUR = 3_600_000;

function setUp(over: { maxMembers?: number; secret?: string } = {}) {
  const time = { ms: START };
  const store = memoryOptInStore();
  const optIn = createOptIn({
    store,
    clock: { now: () => new Date(time.ms) },
    secret: SECRET,
    lists: ["verikora", "folioviv"],
    sources: ["home", "linkedin"],
    maxMembers: 10,
    confirmHours: 48,
    ...over,
  });
  const ask = async (email = "ana@example.com", list = "verikora", source = "home") => {
    const asked = await optIn.request({ list, email, locale: "fr", source });
    if (!asked.ok) throw new Error(asked.reason);
    return asked.confirmToken;
  };
  return { time, optIn, ask };
}

describe("asking to join", () => {
  it("keeps nothing but a count before the link is opened", async () => {
    const { optIn } = setUp();
    const asked = await optIn.request({ list: "verikora", email: " Ana@Example.com ", locale: "fr", source: "home" });
    expect(asked).toMatchObject({ ok: true, email: "ana@example.com", confirmHours: 48 });
    expect(await optIn.totals()).toEqual([{ list: "verikora", source: "home", requested: 1, confirmed: 0 }]);
  });

  it("answers the same to a member and to a new person", async () => {
    const { optIn, ask } = setUp();
    await optIn.confirm("verikora", await ask());
    const again = await optIn.request({ list: "verikora", email: "ana@example.com", locale: "fr" });
    const other = await optIn.request({ list: "verikora", email: "bob@example.com", locale: "fr" });
    expect(Object.keys(again)).toEqual(Object.keys(other));
    expect(again.ok && other.ok).toBe(true);
  });

  it("refuses an unknown list, a bad address and a full list", async () => {
    const { optIn, ask } = setUp({ maxMembers: 1 });
    const ask2 = (list: string, email: string) => optIn.request({ list, email, locale: "en" });
    expect(await ask2("kridoc", "ana@example.com")).toEqual({ ok: false, reason: "unknown-list" });
    expect(await ask2("verikora", "ana@example")).toEqual({ ok: false, reason: "email" });
    await optIn.confirm("verikora", await ask());
    expect(await ask2("verikora", "bob@example.com")).toEqual({ ok: false, reason: "full" });
  });

  it("counts a source the product did not declare as « other »", async () => {
    const { optIn, ask } = setUp();
    await ask("ana@example.com", "verikora", "ana@example.com");
    expect(await optIn.totals()).toEqual([{ list: "verikora", source: OTHER_SOURCE, requested: 1, confirmed: 0 }]);
  });
});

describe("the confirmation link", () => {
  it("adds the person once, with their language, and gives the removal token", async () => {
    const { optIn, ask } = setUp();
    const token = await ask();
    expect(await optIn.confirm("verikora", token)).toMatchObject({ ok: true, locale: "fr", isNew: true });
    expect(await optIn.confirm("verikora", token)).toMatchObject({ ok: true, isNew: false });
    expect(await optIn.totals()).toEqual([{ list: "verikora", source: "home", requested: 1, confirmed: 1 }]);
  });

  it("works until its last millisecond, then says it expired, in the person's language", async () => {
    const { optIn, ask, time } = setUp();
    const token = await ask();
    time.ms = START + 48 * HOUR + 1;
    expect(await optIn.confirm("verikora", token)).toEqual({ ok: false, reason: "expired", locale: "fr" });
    time.ms = START + 48 * HOUR;
    expect(await optIn.confirm("verikora", token)).toMatchObject({ ok: true });
  });

  it("is refused when it was changed, signed by another secret, or made for another list or purpose", async () => {
    const { optIn, ask } = setUp();
    const token = await ask();
    const [body = "", signature = ""] = token.split(".");
    const forged = Buffer.from(
      Buffer.from(body, "base64url").toString().replace("ana@example.com", "eve@example.com"),
    ).toString("base64url");
    const foreign = await setUp({ secret: `${SECRET}-of-someone-else` }).ask();
    const leaving = optIn.leaveToken({ list: "verikora", email: "ana@example.com", locale: "fr" });
    const bad = [`${forged}.${signature}`, body, `${token}.x`, "", ".", "x".repeat(3000), foreign, leaving];
    const refused = { ok: false, reason: "invalid" };
    for (const wrong of bad) expect(await optIn.confirm("verikora", wrong)).toEqual(refused);
    expect(await optIn.confirm("folioviv", token)).toEqual(refused);
    expect(await optIn.leave("verikora", token)).toEqual(refused);
  });

  it("says the list is full when the last place went to someone else", async () => {
    const { optIn, ask } = setUp({ maxMembers: 1 });
    const [first, second] = [await ask("ana@example.com"), await ask("bob@example.com")];
    await optIn.confirm("verikora", first);
    expect(await optIn.confirm("verikora", second)).toEqual({ ok: false, reason: "full", locale: "fr" });
  });
});

describe("the removal link", () => {
  it("still works years later, twice, and on its own list only", async () => {
    const { optIn, ask, time } = setUp();
    const joined = await optIn.confirm("verikora", await ask());
    await optIn.confirm("folioviv", await ask("ana@example.com", "folioviv"));
    if (!joined.ok) throw new Error(joined.reason);
    time.ms = START + 5 * 365 * 24 * HOUR;
    expect(await optIn.leave("folioviv", joined.leaveToken)).toEqual({ ok: false, reason: "invalid" });
    expect(await optIn.leave("verikora", joined.leaveToken)).toEqual({ ok: true, locale: "fr" });
    expect(await optIn.leave("verikora", joined.leaveToken)).toEqual({ ok: true, locale: "fr" });
    expect((await optIn.totals()).map(({ list, confirmed }) => [list, confirmed])).toEqual([
      ["folioviv", 1],
      ["verikora", 0],
    ]);
  });
});

it("refuses a short secret", () => {
  expect(() => setUp({ secret: "short" })).toThrow("OPT_IN_WEAK_SECRET");
});

it("accepts usual addresses and refuses what could break a mail header", () => {
  for (const good of ["ana@example.com", "a.b+c@mail.example.ca", "élodie@example.com"])
    expect(isMailable(good)).toBe(true);
  const long = `${"a".repeat(250)}@example.com`;
  for (const bad of [
    "ana",
    "ana@example",
    "a b@example.com",
    "a@b.com,c@d.com",
    "<ana@example.com>",
    "a,b@example.com",
    "a@b.com\nBcc: c@d.com",
    long,
  ])
    expect(isMailable(bad)).toBe(false);
});

it("the migration keeps one row per list and address, and no address beside the counts", () => {
  const sql = emitMigration(optInSchema, 1, { tables: {} });
  expect(sql).toMatch(/PRIMARY KEY \(list, email\)/);
  expect(sql.slice(sql.indexOf(".requests"))).not.toMatch(/email/);
});

optInStoreContract("memory", () => memoryOptInStore());
