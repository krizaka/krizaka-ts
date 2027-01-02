import { expect, it } from "vitest";

import { JOINED, type Member, type OptInStore } from "./port";

const AT = new Date("2027-01-02T12:00:00.000Z");
const member = (email: string, over: Partial<Member> = {}): Member => ({
  list: "one",
  email,
  locale: "fr",
  source: "home",
  consentedAt: AT,
  ...over,
});

/** What every `OptInStore` must do. `make` gives an empty store. */
export function optInStoreContract(name: string, make: () => OptInStore | Promise<OptInStore>) {
  it(`${name}: a person is on a list once, however often they confirm`, async () => {
    const store = await make();
    expect(await store.join(member("ana@example.com"), 10)).toBe(JOINED.added);
    expect(await store.join(member("ana@example.com", { source: "linkedin" }), 10)).toBe(JOINED.renewed);
    expect(await store.totals()).toEqual([{ list: "one", source: "linkedin", requested: 0, confirmed: 1 }]);
  });

  it(`${name}: leaving one list keeps the person on the other`, async () => {
    const store = await make();
    await store.join(member("ana@example.com"), 10);
    await store.join(member("ana@example.com", { list: "two" }), 10);
    expect(await store.leave("one", "ana@example.com")).toBe(true);
    expect(await store.leave("one", "ana@example.com")).toBe(false);
    expect(await store.totals()).toEqual([{ list: "two", source: "home", requested: 0, confirmed: 1 }]);
  });

  it(`${name}: the last free place goes to one of several people at once, and a member renews on a full list`, async () => {
    const store = await make();
    await store.join(member("first@example.com"), 2);
    const rush = ["a", "b", "c", "d", "e"].map((who) => store.join(member(`${who}@example.com`), 2));
    const results = await Promise.all(rush);
    expect(results.filter((result) => result === JOINED.added)).toHaveLength(1);
    expect(results.filter((result) => result === JOINED.full)).toHaveLength(4);
    expect(await store.isFull("one", 2)).toBe(true);
    expect(await store.isFull("two", 2)).toBe(false);
    expect(await store.join(member("first@example.com"), 2)).toBe(JOINED.renewed);
  });

  it(`${name}: the totals carry a list, a source and counts, never an address`, async () => {
    const store = await make();
    await Promise.all([store.countRequest("one", "home"), store.countRequest("one", "home")]);
    await store.countRequest("one", "linkedin");
    await store.join(member("ana@example.com"), 10);
    const totals = await store.totals();
    expect(totals).toEqual([
      { list: "one", source: "home", requested: 2, confirmed: 1 },
      { list: "one", source: "linkedin", requested: 1, confirmed: 0 },
    ]);
    expect(JSON.stringify(totals)).not.toContain("@");
  });
}
