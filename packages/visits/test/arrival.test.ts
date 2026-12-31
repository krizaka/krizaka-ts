import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ARRIVALS_URL } from "../src/arrival";
import { arrivalOf, countingRefused, firstVisitOf } from "../src/arrival-rules";

const SITE = "www.verikora.com";
const OPENING = { host: SITE, search: "", referrer: "", navigation: "navigate" };

function memory() {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

describe("arrivalOf", () => {
  it("keeps the link's tag and the previous site, never its page", () => {
    const opening = { ...OPENING, search: "?utm_source=linkedin&x=1", referrer: "https://www.linkedin.com/feed/?id=7" };
    expect(arrivalOf(opening, SITE, "month")).toBe(
      '{"referrer":"https://www.linkedin.com","source":"linkedin","first":"month"}',
    );
  });

  it("reads the application a link was opened from, and counts an arrival with neither", () => {
    expect(arrivalOf({ ...OPENING, referrer: "android-app://com.linkedin.android/" }, SITE, "day")).toBe(
      '{"referrer":"android-app://com.linkedin.android","source":"","first":"day"}',
    );
    expect(arrivalOf(OPENING, SITE, "")).toBe('{"referrer":"","source":"","first":""}');
  });

  it.each([
    ["an address", "jane.doe%40example.com"],
    ["a tag longer than a slug", "a".repeat(65)],
  ])("leaves out a tag that is %s", (_name, tag) => {
    expect(arrivalOf({ ...OPENING, search: `?utm_source=${tag}` }, SITE, "")).toBe(
      '{"referrer":"","source":"","first":""}',
    );
  });

  it.each([
    ["a page of the site before", { referrer: `https://${SITE}/fr/` }],
    ["a reload", { navigation: "reload" }],
    ["the back button", { navigation: "back_forward" }],
    ["the development address", { host: "dev.verikora.com" }],
  ])("sends nothing for %s", (_name, change) => {
    expect(arrivalOf({ ...OPENING, ...change }, SITE, "month")).toBeNull();
  });
});

describe("firstVisitOf", () => {
  it.each([
    [null, "month"],
    ["2026-11-30", "month"],
    ["2025-12-30", "month"],
    ["2026-12-01", "day"],
    ["2026-12-30", ""],
    ["not a date", "month"],
  ])("a last visit on %s makes this one « %s »", (last, expected) => {
    expect(firstVisitOf(last, "2026-12-30")).toBe(expected);
  });
});

describe("countingRefused", () => {
  it("keeps nothing in the browser of a visitor who asked nothing", () => {
    const storage = memory();
    expect(countingRefused("?utm_source=linkedin", storage)).toBe(false);
    expect(storage.kept.size).toBe(0);
  });

  it("forgets the last visit with « off », and refuses without a storage", () => {
    const storage = memory();
    storage.setItem("krizaka-visits-last", "2026-12-30");
    expect(countingRefused("?visits=off", storage)).toBe(true);
    expect([...storage.kept]).toEqual([["krizaka-visits", "off"]]);
    expect(countingRefused("?visits=off", null)).toBe(true);
    expect(countingRefused("", null)).toBe(false);
  });

  it("erases the date and refuses the visit even when the storage cannot keep the choice", () => {
    const storage = memory();
    storage.setItem("krizaka-visits-last", "2026-12-30");
    const full = {
      ...storage,
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(countingRefused("?visits=off", full)).toBe(true);
    expect(storage.kept.size).toBe(0);
  });

  it("remembers « off » on the next visits, and « on » forgets it", () => {
    const storage = memory();
    expect(countingRefused("?visits=off", storage)).toBe(true);
    expect(countingRefused("", storage)).toBe(true);
    expect(countingRefused("?visits=on", storage)).toBe(false);
    expect(storage.kept.size).toBe(0);
  });
});

describe("signalArrival", () => {
  const sendBeacon = vi.fn();
  const open = (host: string, search = "", storage: unknown = memory(), { referrer = "", type = "navigate" } = {}) => {
    vi.stubGlobal("location", { host, search });
    vi.stubGlobal("document", { referrer });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("navigator", { sendBeacon });
    vi.stubGlobal("performance", { getEntriesByType: () => [{ type }] });
  };
  /** A fresh module is a freshly loaded page. */
  const load = async () => (await import("../src/arrival")).signalArrival;

  beforeEach(() => {
    vi.resetModules();
    sendBeacon.mockReset().mockReturnValue(true);
    vi.useFakeTimers({ now: new Date("2026-12-31T03:00:00Z") }); // still the 30th in Montréal
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("sends the previous site without its path, the link's tag and the first visit, and nothing else", async () => {
    open(SITE, "?utm_source=LinkedIn&x=1", memory(), { referrer: "https://user:secret@www.linkedin.com/feed/?id=7" });
    (await load())(SITE, new Date());
    expect(sendBeacon.mock.calls).toEqual([
      [ARRIVALS_URL, '{"referrer":"https://www.linkedin.com","source":"linkedin","first":"month"}'],
    ]);
  });

  it.each([
    ["a page of the same site", { referrer: `https://${SITE}/fr/` }],
    ["a reload", { type: "reload" }],
    ["the back button", { type: "back_forward" }],
  ])("sends nothing after %s, and keeps no date", async (_name, opening) => {
    const storage = memory();
    open(SITE, "", storage, opening);
    (await load())(SITE, new Date());
    expect(sendBeacon).not.toHaveBeenCalled();
    expect(storage.kept.size).toBe(0);
  });

  it("signals once per loaded page, even when the component mounts again", async () => {
    open(SITE);
    const signalArrival = await load();
    signalArrival(SITE, new Date());
    signalArrival(SITE, new Date());
    expect(sendBeacon.mock.calls).toEqual([[ARRIVALS_URL, '{"referrer":"","source":"","first":"month"}']]);
  });

  it("says « first » once a day and once a month, in Montréal days, and never sends the date it keeps", async () => {
    const storage = memory();
    const visit = async (at: string) => {
      vi.setSystemTime(new Date(at));
      vi.resetModules();
      open(SITE, "", storage);
      (await load())(SITE, new Date());
      return JSON.parse(sendBeacon.mock.lastCall?.[1] as string).first as string;
    };
    expect(await visit("2026-12-30T15:00:00Z")).toBe("month");
    expect([...storage.kept]).toEqual([["krizaka-visits-last", "2026-12-30"]]);
    expect(await visit("2026-12-31T04:59:00Z")).toBe("");
    expect(await visit("2026-12-31T05:01:00Z")).toBe("day");
    expect(await visit("2027-01-01T05:01:00Z")).toBe("month");
    expect(JSON.stringify(sendBeacon.mock.calls)).not.toMatch(/202\d/);
  });

  it("sends nothing from a browser that asked not to be counted, nor from the development address", async () => {
    open(SITE, "?visits=off");
    (await load())(SITE, new Date());
    vi.resetModules();
    open("dev.verikora.com");
    (await load())(SITE, new Date());
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("keeps no date when the browser did not take the signal", async () => {
    const storage = memory();
    sendBeacon.mockReturnValue(false);
    open(SITE, "", storage);
    (await load())(SITE, new Date());
    expect(storage.kept.size).toBe(0);
  });

  it("counts a browser that refuses the storage, never as a first visit, and keeps a full storage from breaking the page", async () => {
    const denied = () => {
      throw new Error("denied");
    };
    open(SITE, "", { getItem: denied });
    (await load())(SITE, new Date());
    vi.resetModules();
    open(SITE, "", { ...memory(), setItem: denied });
    const signalArrival = await load();
    expect(() => signalArrival(SITE, new Date())).not.toThrow();
    expect(sendBeacon.mock.calls.map(([, body]) => JSON.parse(body as string).first)).toEqual(["", "month"]);
  });

  it("never breaks a page whose browser has no way to signal", async () => {
    open(SITE);
    vi.stubGlobal("navigator", {});
    const signalArrival = await load();
    expect(() => signalArrival(SITE, new Date())).not.toThrow();
  });
});
