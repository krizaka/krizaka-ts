// Is every version on npm? npm answers a publish before it serves the package: @krizaka/ui 3.77.0 took nine minutes (2026-10-30).

const REGISTRY = "https://registry.npmjs.org";
const FIRST_WAIT = 5;
const LONGEST_WAIT = 60;
const BUDGET = 1200;

/** @typedef {import("./waiting.js").Versions} Versions */
/** @typedef {{ trusted: boolean }} Publication `trusted`: published by the workflow's identity, without a token */
/** @typedef {(name: string, version: string) => Promise<Publication | null>} Read null when npm does not serve the version */

/** @type {Read} */
export async function readNpm(name, version) {
  try {
    const response = await fetch(`${REGISTRY}/${encodeURIComponent(name)}/${version}`, {
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const manifest = /** @type {any} */ (await response.json());
    return { trusted: manifest._npmUser?.trustedPublisher !== undefined };
  } catch {
    return null; // asked again: a registry that does not answer is not a version that is missing
  }
}

/**
 * @param {Versions} versions
 * @param {Read} read
 * @returns {Promise<{ out: string[], missing: string[] }>}
 */
export async function onNpm(versions, read) {
  const answers = await Promise.all(
    Object.entries(versions).map(async ([name, version]) => ({
      id: `${name}@${version}`,
      served: (await read(name, version)) !== null,
    })),
  );
  const ids = (/** @type {boolean} */ served) => answers.filter((a) => a.served === served).map((a) => a.id);
  return { out: ids(true), missing: ids(false) };
}

const pause = (/** @type {number} */ seconds) => new Promise((resume) => setTimeout(resume, seconds * 1000));

/**
 * Asks npm until it serves every version or the budget (in seconds) is spent; returns those still missing.
 * @param {Versions} versions
 * @param {Read} [read]
 * @param {{ sleep?: (seconds: number) => Promise<unknown>, budget?: number }} [clock]
 * @returns {Promise<string[]>}
 */
export async function waitForNpm(versions, read = readNpm, { sleep = pause, budget = BUDGET } = {}) {
  let { missing } = await onNpm(versions, read);
  let wait = FIRST_WAIT;
  for (let waited = 0; missing.length > 0 && waited < budget; waited += wait, wait = Math.min(wait * 2, LONGEST_WAIT)) {
    await sleep(wait);
    ({ missing } = await onNpm(versions, read));
  }
  return missing;
}

/**
 * The packages npm took (`publishedPackages` of pnpm's report) that the list to announce does not name: nobody would hear of them.
 * @param {Versions} versions
 * @param {Array<{ name: string, version: string }>} taken
 * @returns {string[]}
 */
export function unlisted(versions, taken) {
  return taken.filter((p) => versions[p.name] !== p.version).map((p) => `${p.name}@${p.version}`);
}
