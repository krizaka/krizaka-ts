import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { helpHref, type HelpRoutes } from "../src/link";

const ROUTES: HelpRoutes = {
  "/": "start",
  "/app/check": "check-a-document",
  "/app/documents/[id]": "read-a-report",
  "/app/documents/new": "add-a-document",
  "/app/documents/[id]/share": "share-a-report",
  "/app/settings": null,
  "/app/[section]": "find-a-section",
  "/guide/[...rest]": "read-the-guide",
};
const at = (address: string, routes = ROUTES) => helpHref("/help", routes, address);

describe("the help entry of a screen", () => {
  it("a real address finds its page", () => {
    expect(at("/fr/app/documents/123")).toBe("/fr/help/read-a-report");
    expect(at("/fr/app/documents/123/share")).toBe("/fr/help/share-a-report");
    expect(at("/app/check/")).toBe("/help/check-a-document");
    expect(at("/en")).toBe("/en/help/start");
    expect(at("/frais")).toBe("/help");
  });
  it("a literal segment wins over a dynamic one, and [...x] takes the rest", () => {
    expect(at("/en/app/documents/new")).toBe("/en/help/add-a-document");
    const other = Object.fromEntries(Object.entries(ROUTES).reverse());
    expect(at("/en/app/documents/new", other)).toBe("/en/help/add-a-document");
    expect(at("/app/check", { "/[...all]": "all", "/[a]/check": "a", "/app/[b]": "b" })).toBe("/help/b");
    expect(at("/guide/a/b/c")).toBe("/help/read-the-guide");
    expect(at("/guide")).toBe("/help");
  });
  it("leads to the contents when no page or several name the screen", () => {
    expect(at("/fr/console/users")).toBe("/fr/help");
    expect(at("/fr/app/settings")).toBe("/fr/help");
    expect(at("/fr/app/check", {})).toBe("/fr/help");
  });
  it("the link entry stays light", () => {
    const source = readFileSync(new URL("../src/link.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/\bimport\b|\brequire\b|\bexport .* from\b/);
  });
});
