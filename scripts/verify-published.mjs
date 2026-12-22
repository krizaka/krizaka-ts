// After `changeset publish`: every package it reports as published must be visible on npm. npm can lag a few minutes behind a
// green publish (@krizaka/storage@0.3.1 showed 0.3.0 for ~4 min), so a consumer that installs right after the run fails.
// Usage: node scripts/verify-published.mjs '<publishedPackages JSON of changesets/action>'
// With `--expect-from-log <file>` (the publish script's log): an empty list while the log names a package exits 1, so a publish
// whose output never reached this step fails loudly instead of verifying nothing.
// Retries with backoff for a few minutes, then fails with the list of missing packages.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function parsePublished(json) {
  const list = JSON.parse(json || "[]");
  return list.map((p) => ({ name: p.name, version: p.version }));
}

/** The `New tag: <name>@<version>` lines of the publish log. */
export function parseLog(text) {
  const prefix = "New tag: ";
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith(prefix))
    .map((line) => line.slice(prefix.length).trim())
    .filter((tag) => tag.lastIndexOf("@") > 0)
    .map((tag) => ({ name: tag.slice(0, tag.lastIndexOf("@")), version: tag.slice(tag.lastIndexOf("@") + 1) }));
}

/** The log's packages missing from the verified list: non-empty means the publish output reached us empty or short. */
export function unreported(packages, logged) {
  return logged.filter((l) => !packages.some((p) => p.name === l.name && p.version === l.version));
}

/** Returns the packages whose version `visible(name, version)` does not see. */
export async function missingPackages(packages, visible) {
  const missing = [];
  for (const p of packages) if (!(await visible(p.name, p.version))) missing.push(p);
  return missing;
}

/** Retries `check` over `delays` (ms) until nothing is missing; returns the packages still missing. */
export async function waitForPackages(
  packages,
  visible,
  {
    delays = [0, 10_000, 20_000, 40_000, 60_000, 60_000, 60_000],
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  } = {},
) {
  let missing = packages;
  for (const d of delays) {
    if (d) await sleep(d);
    missing = await missingPackages(missing, visible);
    if (missing.length === 0) return [];
  }
  return missing;
}

async function visibleOnNpm(name, version) {
  try {
    const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}/${version}`, {
      headers: { "cache-control": "no-cache" },
    });
    return response.ok;
  } catch {
    return false;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = args.indexOf("--expect-from-log");
  const logFile = flag >= 0 ? args[flag + 1] : undefined;
  const positional = args.filter((_, i) => i !== flag && i !== flag + 1);
  const packages = parsePublished(positional[0]);
  const logged = logFile && existsSync(logFile) ? parseLog(readFileSync(logFile, "utf8")) : [];
  const unseen = unreported(packages, logged);
  if (unseen.length > 0) {
    const list = unseen.map((p) => `  ${p.name}@${p.version}`).join("\n");
    console.error(
      `The publish output was empty or incomplete: the publish log names packages the changesets output does not (nothing would be verified or dispatched):\n${list}`,
    );
    process.exit(1);
  }
  const missing = await waitForPackages(packages, visibleOnNpm);
  if (missing.length > 0) {
    const list = missing.map((p) => `  ${p.name}@${p.version}`).join("\n");
    console.error("Not visible on npm after the publish:\n" + list);
    process.exit(1);
  }
  console.log(`${packages.length} published package(s) visible on npm`);
}
