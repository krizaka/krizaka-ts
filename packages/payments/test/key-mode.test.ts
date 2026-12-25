import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ensureCatalogue, secretKeyMode, stripeCall } from "../src/index";

// The setup command imports the built package; here it runs on the sources, so no build is needed.
vi.mock("../dist/index.js", () => import("../src/index"));

/** Obviously fake keys: a prefix and one word. */
const TEST_KEYS = ["sk_test_fake", "rk_test_fake"];
const LIVE_KEYS = [
  "sk_live_fake",
  "rk_live_fake",
  "pk_test_fake",
  "sk_org_fake",
  "SK_TEST_fake",
  " sk_test_fake",
  "fake_sk_test_",
  "sk_test",
  "",
];

const catalogue = { product: "demo", plans: [], portal: { headline: "Demo", cancel: "at_period_end" as const } };

/** A fake processor: it holds nothing and accepts everything; no call leaves the test. */
const processor = () => vi.fn<typeof fetch>(async () => Response.json({ data: [] }));

/** What a price sync does: the mode comes from the key, and nobody says « owner ». */
async function sync(secretKey: string, fetch: typeof globalThis.fetch, owner?: boolean) {
  const { call, mode } = stripeCall({ secretKey, fetch });
  return ensureCatalogue(call, catalogue, { mode, owner });
}

describe("the mode of a key", () => {
  it.each(TEST_KEYS)("%s is a test key", (key) => {
    expect(secretKeyMode(key)).toBe("test");
    expect(stripeCall({ secretKey: key }).mode).toBe("test");
  });

  it.each(LIVE_KEYS)("« %s » is not a test key, so it is live", (key) => {
    expect(secretKeyMode(key)).toBe("live");
    expect(stripeCall({ secretKey: key }).mode).toBe("live");
  });
});

describe("the price sync", () => {
  it.each(TEST_KEYS)("runs with %s", async (key) => {
    await expect(sync(key, processor())).resolves.toMatchObject({ portal: "created" });
  });

  it.each(LIVE_KEYS)("refuses « %s » without the owner's flag, before any call", async (key) => {
    const fetch = processor();
    await expect(sync(key, fetch)).rejects.toThrow(/owner/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("runs with a live key when the owner says so", async () => {
    await expect(sync("rk_live_fake", processor(), true)).resolves.toMatchObject({ portal: "created" });
  });
});

describe("the setup command", () => {
  const argv = process.argv;
  const bin = pathToFileURL(join(import.meta.dirname, "..", "bin", "payments-setup.mjs")).href;
  let fetch: ReturnType<typeof processor>;

  beforeEach(() => {
    vi.resetModules();
    fetch = processor();
    vi.stubGlobal("fetch", fetch);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
  });
  afterEach(() => {
    process.argv = argv;
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  async function setup(secretKey: string, ...flags: string[]) {
    const file = join(mkdtempSync(join(tmpdir(), "krizaka-payments-")), "catalogue.json");
    writeFileSync(file, JSON.stringify(catalogue));
    vi.stubEnv("PAYMENTS_STRIPE_SECRET_KEY", secretKey);
    process.argv = ["node", "krizaka-payments-setup", "--catalogue", file, ...flags];
    await import(bin);
  }

  it.each(TEST_KEYS)("runs with %s", async (key) => {
    await setup(key);
    expect(console.log).toHaveBeenCalledWith("mode: test");
    expect(fetch).toHaveBeenCalled();
  });

  it.each(["sk_live_fake", "rk_live_fake", "sk_org_fake"])(
    "refuses %s without the owner's flag, before any call",
    async (key) => {
      await expect(setup(key)).rejects.toThrow(/owner/);
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("runs with a live key and --i-am-the-owner", async () => {
    await setup("rk_live_fake", "--i-am-the-owner");
    expect(console.log).toHaveBeenCalledWith("mode: live");
    expect(fetch).toHaveBeenCalled();
  });
});
