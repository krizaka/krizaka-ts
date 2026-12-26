// The text of a family's release: what changed, once, with the packages it concerns. The changelog of each package stays the detail.

/** @typedef {import("./waiting.js").Versions} Versions */

const LEVELS = ["Major Changes", "Minor Changes", "Patch Changes"];

/**
 * The one version of the family, or null while its packages carry several.
 * @param {Versions} versions
 * @returns {string | null}
 */
export function familyVersion(versions) {
  const [version, ...others] = new Set(Object.values(versions));
  return others.length === 0 ? (version ?? null) : null;
}

/**
 * The text of each `<marker> title` part of a changelog, by title.
 * @param {string} text
 * @param {"##" | "###"} marker
 * @returns {Map<string, string>}
 */
function parts(text, marker) {
  const cut = `\n${text}`.split(`\n${marker} `).slice(1);
  return new Map(cut.map((part) => [part.split("\n", 1)[0].trim(), part.slice(part.indexOf("\n") + 1)]));
}

/**
 * The entries of a list, without those that only name the family's own packages.
 * @param {string} text
 * @param {string[]} names
 * @returns {string[]}
 */
function entries(text, names) {
  const items = `\n${text}`.split("\n- ").slice(1);
  const follows = (/** @type {string} */ item) =>
    item.startsWith("Updated dependencies") || names.some((name) => item.startsWith(`${name}@`));
  return items.filter((item) => !follows(item)).map((item) => item.trimEnd());
}

/**
 * @param {string} version
 * @param {Record<string, string>} changelogs the CHANGELOG.md of each package, by name
 * @returns {string}
 */
export function familyNotes(version, changelogs) {
  const names = Object.keys(changelogs);
  const code = (/** @type {string[]} */ list) => list.map((name) => `\`${name}\``).join(", ");
  const sections = LEVELS.flatMap((level) => {
    /** @type {Map<string, string[]>} */
    const said = new Map();
    for (const [name, text] of Object.entries(changelogs)) {
      const changes = parts(parts(text, "##").get(version) ?? "", "###").get(level) ?? "";
      for (const entry of entries(changes, names)) said.set(entry, [...(said.get(entry) ?? []), name]);
    }
    const lines = [...said].map(([entry, by]) => `- ${entry} (${code(by)})`);
    return lines.length > 0 ? [`## ${level}\n\n${lines.join("\n")}\n`] : [];
  });
  return [...sections, `Every package carries ${version}: ${code(names)}.\n`].join("\n");
}
