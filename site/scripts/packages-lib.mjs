/* The pure half of the generator (scripts/gen-packages.mjs): everything that turns a package of ../packages into the words of
   its page — README made safe for MDX, relative links made absolute, the exports read from the TypeScript program, the
   changelog, the page itself in each language. It only reads the sources and drops the pages it no longer owns; it never
   fetches, so tests/packages.test.mjs reads it directly. */

import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

import { brands } from "@krizaka/org";
import ts from "typescript";

export { publicPackages } from "./public-packages.mjs";

export const SITE_URL = "https://ts.krizaka.com";
export const REPOSITORY_URL = "https://github.com/krizaka/krizaka-ts";
export const NPM_URL = "https://www.npmjs.com/package";

const PRODUCT_NAME = new RegExp(brands.map((brand) => brand.id).join("|"), "i");

/** Does the text name one of the products of @krizaka/org? */
export const namesProduct = (text) => PRODUCT_NAME.test(text);

/** Removes from `dir` the pages of packages that are not in `ids`; the hand-written start page stays. */
export function deleteStalePages(dir, ids) {
  const written = new Set(["start", ...ids].flatMap((id) => [`${id}.mdx`, `${id}.fr.mdx`]));
  for (const file of readdirSync(dir)) if (file.endsWith(".mdx") && !written.has(file)) rmSync(join(dir, file));
}

/** The page of a package: its folder name (`api-keys`), the URL `/api-keys/`. */
export const slugOf = (dir) => dir;

/** Applies `fn` to the prose of a Markdown text only: not to fenced code, not to inline code spans. */
export function onProse(markdown, fn) {
  let fence = null;
  return markdown
    .split("\n")
    .map((line) => {
      const open = line.match(/^\s*(`{3,}|~{3,})/);
      if (fence) {
        if (open && open[1][0] === fence[0] && open[1].length >= fence.length) fence = null;
        return line;
      }
      if (open) {
        fence = open[1];
        return line;
      }
      return line
        .split(/(`+[^`]*`+)/)
        .map((part, i) => (i % 2 === 1 ? part : fn(part)))
        .join("");
    })
    .join("\n");
}

/** MDX reads `{` as an expression and `<` as a tag: in prose they are escaped (autolinks `<https://…>` are kept). */
export const mdxSafe = (markdown) =>
  onProse(markdown, (text) =>
    text
      .replace(/<(https?:\/\/[^>\s]+)>/g, "\uE000$1\uE001")
      .replace(/[{}]/g, (c) => `\\${c}`)
      .replaceAll("<", "&lt;")
      .replaceAll("\uE000", "<")
      .replaceAll("\uE001", ">"),
  );

/** A README's relative links and images, made absolute on GitHub (the page is not in the repository's folder). */
export function absolutizeLinks(markdown, dir) {
  const base = `${REPOSITORY_URL}/blob/main/packages/${dir}/`;
  return onProse(markdown, (text) =>
    text.replace(/(\]\()([^)\s]+)(\))/g, (whole, open, href, close) =>
      /^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href) ? whole : `${open}${new URL(href, base).href}${close}`,
    ),
  );
}

/** The README without its first heading (the page has its own title). */
export const withoutTitle = (readme) => readme.replace(/^\s*# .*\n+/, "");

/* ─── Exports, read from the TypeScript program of the package ─── */

const firstSentence = (text) => {
  const flat = text.replace(/\s+/g, " ").trim();
  const cut = flat.match(/^(.+?[.!?])(\s|$)/)?.[1] ?? flat;
  return cut.length > 160 ? `${cut.slice(0, 157).trimEnd()}…` : cut;
};

/** The exported names of a module (`entry`), each with its kind and the first sentence of its documentation comment. */
export function exportsOf(entry) {
  // a file that is no TypeScript or JavaScript module (a JSON map, .editorconfig) or that a package without sources
  // (plain JavaScript, no build: @krizaka/config) does not have, exports no names
  if (!entry || !/\.(ts|mts|js|mjs|cjs)$/.test(entry) || !existsSync(entry)) return [];
  const program = ts.createProgram([entry], {
    allowJs: true,
    noEmit: true,
    skipLibCheck: true,
    allowImportingTsExtensions: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022,
    strict: true,
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  if (!source) throw new Error(`${entry}: not found`);
  const module = checker.getSymbolAtLocation(source);
  if (!module) return [];
  const kindOf = (symbol) => {
    const F = ts.SymbolFlags;
    if (symbol.flags & F.Class) return "class";
    if (symbol.flags & F.Function) return "function";
    if (symbol.flags & F.Enum) return "enum";
    if (symbol.flags & F.Variable) {
      const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
      return declaration && checker.getTypeOfSymbolAtLocation(symbol, declaration).getCallSignatures().length > 0
        ? "function"
        : "const";
    }
    return "type";
  };
  return checker
    .getExportsOfModule(module)
    .map((exported) => {
      const target = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
      return {
        name: exported.getName(),
        kind: kindOf(target),
        summary: firstSentence(ts.displayPartsToString(target.getDocumentationComment(checker))),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The source file behind a package.json `exports` entry (`./dist/testkit.js` → `src/testkit.ts`). */
export const sourceOfExport = (target) => {
  const file = typeof target === "string" ? target : (target.import ?? target.default ?? target.types);
  if (typeof file !== "string") return null;
  // a built package maps dist/ to src/; a plain-JavaScript one (no build) exports its files as they are
  return file.startsWith("./dist/")
    ? file.replace(/^\.\/dist\//, "src/").replace(/\.(d\.ts|js|mjs|cjs)$/, ".ts")
    : file;
};

/* ─── The changelog (Changesets) ─── */

/** The package whose data is the products' public names. */
const NAMES_PRODUCTS = "org";

const CREDIT = /Thanks \[@.*?! - /g;

/** The first name of « (Name, 2026-01-31) »: the date stays. */
const NAME_BEFORE_DATE = /\(\p{Lu}\p{Ll}+, (?=\d{4}-\d{2}-\d{2})/gu;

/** Does the text describe an account of a development environment? */
const describesDevAccount = (text) =>
  /\b(dev|development|QA) accounts?\b/i.test(text) || (/\bon dev\b/i.test(text) && /\baccounts?\b/i.test(text));

/** A person's words after a date, « (2026-01-31: « … ») »: the date stays, the words go. */
const QUOTE_AFTER_DATE = /(\d{4}-\d{2}-\d{2}): (?:«[^»]*»|“[^”]*”)/g;

/** The words that may be an e-mail address: one character class, so the search never backtracks. */
const ADDRESS_LIKE = /[\w.+@-]+/g;

/** Stands for a company address while the words around it are settled. */
const ADDRESS = "\uE002";
const ADDRESSES_IN_A_ROW = /\uE002(?:(?:,| and) \uE002)*/g;

const markAddress = (word) => {
  const stop = word.endsWith(".") ? "." : "";
  const bare = word.slice(0, word.length - stop.length);
  return bare.toLowerCase().endsWith("@krizaka.com") ? `${ADDRESS}${stop}` : word;
};

const withoutAddresses = (text) =>
  text
    .replace(ADDRESS_LIKE, markAddress)
    .replaceAll(`\`${ADDRESS}\``, ADDRESS)
    .replace(ADDRESSES_IN_A_ROW, (run) => (run === ADDRESS ? "a company address" : "company addresses"));

/** The changelog's words without what only the company uses, where the sentence reads on without it. */
const withoutPrivateWords = (changelog) =>
  withoutAddresses(changelog.replace(CREDIT, "").replace(NAME_BEFORE_DATE, "(").replace(QUOTE_AFTER_DATE, "$1"));

/** The changelog without the entries `leftOut` accepts. An entry is a top-level bullet with its indented lines. */
function withoutEntries(changelog, leftOut) {
  const kept = [];
  let entry = [];
  let left = 0;
  const close = () => {
    if (leftOut(entry.join("\n"))) left += 1;
    else kept.push(...entry);
    entry = [];
  };
  for (const line of changelog.split("\n")) {
    const continues = entry.length > 0 && (line === "" || /^\s/.test(line));
    if (!continues) close();
    if (continues || line.startsWith("- ")) entry.push(line);
    else kept.push(line);
  }
  close();
  return { text: withoutEmptyKinds(kept).join("\n"), left };
}

/** Drops a « Minor Changes » heading that has no entry left under it. */
function withoutEmptyKinds(lines) {
  return lines.filter((line, i) => {
    if (!/^### (Major|Minor|Patch) Changes$/.test(line)) return true;
    const next = lines.slice(i + 1).find((l) => l.trim() !== "");
    return next !== undefined && !next.startsWith("#");
  });
}

/**
 * CHANGELOG.md of a package as page Markdown: a heading per version, the kind of change in bold, the commit hash and the
 * author's credit, a name before a date, a person's words and the company's addresses cut. An entry about one product, or
 * about a development account, is left out; the page then links to the full file.
 */
export function changelogBody(changelog, id, fullLabel) {
  const { text, left } = withoutEntries(
    withoutPrivateWords(changelog),
    (entry) => describesDevAccount(entry) || (id !== NAMES_PRODUCTS && namesProduct(entry)),
  );
  const body = mdxSafe(
    text
      .replace(/^\s*# .*\n+/, "")
      .replace(/^## (.+)$/gm, "### $1")
      .replace(/^### (Major|Minor|Patch) Changes$/gm, "**$1 changes**")
      .replace(/^- [0-9a-f]{7,}: /gm, "- ")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
  return left ? `${body}\n\n[${fullLabel}](${REPOSITORY_URL}/blob/main/packages/${id}/CHANGELOG.md)` : body;
}

/* ─── The page ─── */

/** The install command, in a page: the `InstallTabs` component (app/components/mdx.tsx), which draws @krizaka/ui's CodeTabs with a copy button. */
export const installTabs = (name) => `<InstallTabs name="${name}" />`;

const cell = (text) =>
  text
    .replaceAll("\\", "\\\\")
    .replaceAll("|", String.raw`\|`)
    .replace(/[{}]/g, (c) => `\\${c}`)
    .replaceAll("<", "&lt;");

function exportsTable(items, t) {
  const rows = items.map((e) => `| \`${e.name}\` | ${t.kinds[e.kind]} | ${cell(e.summary)} |`);
  return [`| ${t.exports.name} | ${t.exports.kind} | ${t.exports.summary} |`, "| :-- | :-- | :-- |", ...rows].join(
    "\n",
  );
}

// A range is code: `<0.50` as text would open an MDX tag.
const list = (record) => Object.entries(record ?? {}).map(([name, range]) => `\`${name}\` \`${range}\``);

/**
 * The MDX page of one package in one language.
 * @param pkg      { id, name, version|null, license, node, dependencies, peerDependencies, exports, subpaths, readme, changelog }
 * @param locale   "en" | "fr"
 * @param messages the dictionary of that language (messages/<locale>.json)
 */
export function renderPage(pkg, locale, messages) {
  const t = messages.docs;
  const hook = messages.packages[pkg.id]?.hook;
  if (!hook) throw new Error(`messages: packages.${pkg.id}.hook is missing (${locale})`);
  const npmUrl = `${NPM_URL}/${pkg.name}`;
  const sourceUrl = `${REPOSITORY_URL}/tree/main/packages/${pkg.id}`;
  const facts = [
    pkg.version
      ? `| ${t.facts.version} | %${pkg.name}% ([npm](${npmUrl})) |`
      : `| ${t.facts.version} | ${t.facts.unpublished} |`,
    `| ${t.facts.license} | ${pkg.license} |`,
    pkg.node ? `| ${t.facts.node} | \`${pkg.node}\` |` : null,
    `| ${t.facts.dependencies} | ${list(pkg.dependencies).join(", ") || t.facts.none} |`,
    list(pkg.peerDependencies).length ? `| ${t.facts.peers} | ${list(pkg.peerDependencies).join(", ")} |` : null,
    `| ${t.facts.source} | [${pkg.id}](${sourceUrl}) |`,
  ].filter(Boolean);

  const parts = [
    `---\ntitle: ${JSON.stringify(pkg.name)}\ndescription: ${JSON.stringify(hook)}\n---`,
    `## ${t.install.title}`,
    installTabs(pkg.name),
    pkg.subpaths.length
      ? t.install.subpaths.replace("{paths}", pkg.subpaths.map((s) => `\`${pkg.name}${s.path.slice(1)}\``).join(", "))
      : null,
    locale === "fr" ? `> ${t.readmeNote}` : null,
    mdxSafe(absolutizeLinks(withoutTitle(pkg.readme), pkg.id)).trim(),
    `## ${t.exports.title}`,
    t.exports.lead.replace("{count}", String(pkg.exports.length)),
    exportsTable(pkg.exports, t),
    ...pkg.subpaths.flatMap((s) => [`### \`${pkg.name}${s.path.slice(1)}\``, exportsTable(s.exports, t)]),
    `## ${t.facts.title}`,
    [`| | |`, "| :-- | :-- |", ...facts].join("\n"),
    pkg.changelog ? `## ${t.changelog.title}\n\n${changelogBody(pkg.changelog, pkg.id, t.changelog.full)}` : null,
  ];
  return `${parts.filter((p) => p !== null).join("\n\n")}\n`;
}

/** content/docs/meta.json (and meta.fr.json): `start`, then the packages in the order of the repository's README. */
export const metaOf = (title, ids, labels) => ({ title, pages: ["start", `---${labels.packages}---`, ...ids] });

/** The packages in the order of the repository README's table (`packages/<dir>#readme`); a package the README does not list fails. */
export function orderFromReadme(readme, dirs) {
  const listed = [...readme.matchAll(/\]\(packages\/([a-z0-9-]+)(?:#readme)?\)/g)]
    .map((m) => m[1])
    .filter((d, i, all) => all.indexOf(d) === i);
  const missing = dirs.filter((d) => !listed.includes(d));
  if (missing.length)
    throw new Error(`README.md does not list ${missing.join(", ")} — the repository README is the catalogue`);
  return listed.filter((d) => dirs.includes(d));
}
