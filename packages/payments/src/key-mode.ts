export type KeyMode = "test" | "live";

const TEST_PREFIXES = ["sk_test_", "rk_test_"];

/** The mode of a processor's secret key: test mode is recognised by its prefix, everything else is live. */
export function secretKeyMode(secretKey: string): KeyMode {
  return TEST_PREFIXES.some((prefix) => secretKey.startsWith(prefix)) ? "test" : "live";
}
