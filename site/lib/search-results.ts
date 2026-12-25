/* What the search dialog lists, from what the index answers. Pure: no I/O, no React. */

import type { SearchResultItem, SearchResultRecord } from "fumadocs-core/search/client";
import type { GuideGroup } from "./source";

export interface ResultGroup {
  id: string;
  title: string;
  items: { id: string; label: string; url: string }[];
}

type Node = SearchResultRecord["hastContent"]["children"][number];

/** The words of a result, without the Markdown the index keeps. */
function textOf(nodes: readonly Node[]): string {
  return nodes.map(wordsOf).join("");
}

function wordsOf(node: Node): string {
  if ("children" in node) return textOf(node.children);
  return "value" in node ? node.value : "";
}

/** One group per page, under its title: the page itself, then the places where the word is. A result of the index follows its page. */
export function resultGroups(items: readonly SearchResultItem[]): ResultGroup[] {
  const groups: ResultGroup[] = [];
  for (const item of items) {
    const record = item.type === "table" ? item.rows[0] : item;
    const label = textOf(record.hastContent.children).trim();
    const entry = { id: record.id, label, url: record.url };
    if (item.type === "page") groups.push({ id: record.id, title: label, items: [entry] });
    else groups.at(-1)?.items.push(entry);
  }
  return groups;
}

/** The pages by group, those whose title has the word; all of them before a word is typed. */
export function filterGuides(guides: readonly GuideGroup[], word: string): ResultGroup[] {
  const wanted = word.trim().toLowerCase();
  return guides
    .map((group) => ({
      id: group.title,
      title: group.title,
      items: group.guides
        .filter((guide) => guide.title.toLowerCase().includes(wanted))
        .map((guide) => ({ id: guide.url, label: guide.title, url: guide.url })),
    }))
    .filter((group) => group.items.length > 0);
}
