#!/usr/bin/env node
// krizaka-export-guard <dir> | --origin <url> (--route <path>... | --routes <file.json>)
//   --product <id> [--status <status>] [--licence <id>] [--allow-amount <"49 $">]... [--code-name <name>]...
// Fails (exit 1, one `file:line rule message` per finding) when a product's public face, a static export or a running site
// (each public route of the origin, krizaka-internal#8034), carries a sign-in link, a
// dev. host, a retired code name, an e-mail outside /privacy, an amount outside the allowed list, « Bientôt » / « Soon » on
// an offer, another licence name or a status different from @krizaka/org (krizaka-internal#4148). Without --code-name and
// --status the product's own @krizaka/org (resolved from the working directory) is the source.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { checkExport, formatFinding } from "../export-guard/export-guard.js";

const TEXT = /\.(html?|txt|xml|json|md|webmanifest)$/i;

/** @param {string} root @param {string} dir @returns {{ path: string, content: string }[]} */
function readTree(root, dir = root) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return readTree(root, full);
    return TEXT.test(name) ? [{ path: relative(root, full), content: readFileSync(full, "utf8") }] : [];
  });
}

/** The entry, rebuilt one segment at a time from the directory listings under the working directory: never outside it. @param {string} base @param {string} wanted */
function entryInside(base, wanted) {
  let current = base;
  for (const segment of wanted.split(/[\\/]/).filter((part) => part !== "" && part !== ".")) {
    const entry = readdirSync(current).find((name) => name === segment);
    if (entry === undefined) return undefined;
    current = join(current, entry);
  }
  return current;
}

const ROUTE_TIMEOUT_MS = 30_000;

/** @param {string} message @returns {never} */
function refuseRun(message) {
  console.error(`krizaka-export-guard: ${message}`);
  process.exit(2);
}

/** Whether a route is the very path that will be asked: « //host », a tab or « .. » would read another page than the one named. @param {string} route */
function isPlainPath(route) {
  const base = "https://origin.invalid";
  return URL.canParse(route, base) && new URL(route, base).pathname === route && new URL(route, base).origin === base;
}

/** The public routes to ask, each once: `--route` and the JSON list of `--routes`. @param {string[]} named @param {string | undefined} file */
function routesOf(named, file) {
  /** @type {unknown} */
  let listed = [];
  if (file !== undefined) {
    try {
      listed = JSON.parse(readFileSync(entryInside(process.cwd(), file) ?? "", "utf8"));
    } catch {
      refuseRun("--routes must be a JSON file inside the working directory.");
    }
  }
  if (!Array.isArray(listed)) refuseRun('--routes must hold a list of paths, ["/fr", "/en"].');
  const routes = [...new Set([...named, ...listed])];
  if (routes.length === 0) refuseRun("--origin needs its public routes (--route or --routes): it would check nothing.");
  const wrong = routes.find((route) => typeof route !== "string" || !isPlainPath(route));
  if (wrong !== undefined)
    refuseRun(`a route is a plain path of the origin, « /fr/pricing », without a query: ${JSON.stringify(wrong)}`);
  return routes;
}

/**
 * The site to ask: this machine, or a host of ours. The address is rebuilt from the catalogue of `@krizaka/org`, never taken from the
 * argument, so a wrong `--origin` cannot send the guard to another host.
 * @param {string} value
 */
async function originOf(value) {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (url?.href !== `${url?.origin}/`) refuseRun("--origin is a scheme and a host alone, https://www.example.com.");
  if (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) {
    return `http://127.0.0.1:${Number(url.port || 80)}`;
  }
  const { org } = await loadOrg().catch(() => refuseRun("--origin of a live site needs @krizaka/org installed here."));
  /** @type {string[]} */
  const ours = org.members.flatMap((/** @type {{ urls: Record<string, unknown> }} */ member) =>
    Object.values(member.urls).filter((address) => typeof address === "string"),
  );
  return (
    ours.find((address) => address === url.origin) ??
    refuseRun(`${url.origin} is not a site of @krizaka/org's catalogue.`)
  );
}

/**
 * One public route of a running site: its page, or the finding that it does not answer 200 (a redirect is another route's page).
 * @param {string} origin @param {string} route
 * @returns {Promise<{ page: { path: string, content: string } } | { finding: { file: string, line: number, rule: string, message: string } }>}
 */
async function readRoute(origin, route) {
  /** @param {string} message */
  const unreachable = (message) => ({ finding: { file: route, line: 0, rule: "unreachable", message } });
  try {
    const response = await fetch(new URL(route, origin), {
      redirect: "manual",
      signal: AbortSignal.timeout(ROUTE_TIMEOUT_MS),
    });
    const content = await response.text();
    if (response.status !== 200) return unreachable(`a public route answers 200, this one answered ${response.status}`);
    const isPage = /^text\/html\b/i.test(response.headers.get("content-type") ?? "") && content.trim() !== "";
    return isPage
      ? { page: { path: route, content } }
      : unreachable("a public route answers a page, this one answered 200 with none");
  } catch (error) {
    return unreachable(
      `a public route answers 200, this one did not answer (${error instanceof Error ? error.message : error})`,
    );
  }
}

/** @returns {Promise<any>} */
async function loadOrg() {
  // Its entry is exported for `import` alone, which `createRequire` does not resolve: find the package, then its entry.
  const manifest = createRequire(join(process.cwd(), "noop.js")).resolve("@krizaka/org/package.json");
  const { exports } = JSON.parse(readFileSync(manifest, "utf8"));
  return import(pathToFileURL(join(dirname(manifest), exports["."].import)).href);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    product: { type: "string" },
    origin: { type: "string" },
    route: { type: "string", multiple: true, default: [] },
    routes: { type: "string" },
    status: { type: "string" },
    licence: { type: "string", default: "FSL-1.1-ALv2" },
    "allow-amount": { type: "string", multiple: true, default: [] },
    "code-name": { type: "string", multiple: true, default: [] },
  },
});
const [dir] = positionals;
const live = values.origin !== undefined;
const asksRoutes = (values.route ?? []).length > 0 || values.routes !== undefined;
if (Boolean(dir) === live || (asksRoutes && !live) || !values.product) {
  console.error(
    "usage: krizaka-export-guard (<dir> | --origin <url> (--route <path>... | --routes <file.json>)) --product <id> [--status s] [--licence id] [--allow-amount a]... [--code-name n]...",
  );
  process.exit(2);
}

let codeNames = values["code-name"] ?? [];
let status = values.status;
if (codeNames.length === 0 || !status) {
  try {
    const org = await loadOrg();
    if (codeNames.length === 0) codeNames = Object.keys(org.CODE_NAMES);
    if (!status) status = org.org.products.find((/** @type {{ id: string }} */ p) => p.id === values.product)?.status;
  } catch {
    console.error("krizaka-export-guard: @krizaka/org is not resolvable here: pass --code-name and --status.");
    process.exit(2);
  }
}
if (!status) {
  console.error(`krizaka-export-guard: no status for product "${values.product}".`);
  process.exit(2);
}

/** The files of the export folder. @param {string} wanted */
function readFolder(wanted) {
  const root = entryInside(process.cwd(), wanted);
  if (root === undefined || !statSync(root).isDirectory()) {
    refuseRun("the export folder must be an existing folder inside the working directory.");
  }
  return readTree(root);
}

/** @returns {Promise<{ files: { path: string, content: string }[], unanswered: import("../export-guard/export-guard.js").Finding[] }>} */
async function readPublicFace() {
  if (values.origin === undefined) return { files: readFolder(dir ?? ""), unanswered: [] };
  const origin = await originOf(values.origin);
  const answers = await Promise.all(
    routesOf(values.route ?? [], values.routes).map((route) => readRoute(origin, route)),
  );
  return {
    files: answers.flatMap((answer) => ("page" in answer ? [answer.page] : [])),
    unanswered: answers.flatMap((answer) => ("finding" in answer ? [answer.finding] : [])),
  };
}

const { files, unanswered } = await readPublicFace();
const findings = [
  ...unanswered,
  ...checkExport(files, {
    codeNames,
    allowedAmounts: values["allow-amount"] ?? [],
    licence: values.licence ?? "FSL-1.1-ALv2",
    status,
  }),
];
if (findings.length > 0) {
  console.error(findings.map(formatFinding).join("\n"));
  console.error(`krizaka-export-guard: ${findings.length} finding(s) in the public face of ${values.product}.`);
  process.exit(1);
}
console.log(`krizaka-export-guard: the public face of ${values.product} is clean.`);
