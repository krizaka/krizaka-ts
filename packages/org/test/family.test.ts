import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";

import { brands, family, familyEntry, familyName, org, orgSchema } from "../src";

// The naming rule (founder, 2026-10-30, krizaka/krizaka-internal#754): one name per entry, written here only.
describe("the family's names", () => {
  it("calls the company Krizaka and every product by its own name, never prefixed", () => {
    expect(familyName("krizaka")).toBe("Krizaka");
    expect(org.products.map((p) => p.name)).toEqual(["Sovkora", "Verikora", "Folioviv", "Kridoc"]);
    for (const p of org.products) {
      expect(p.name).not.toMatch(/^Krizaka /);
      expect(familyEntry(p.id).short).toBe(p.name);
    }
  });

  it("calls every library and tool « Krizaka <X> », its short name the <X>", () => {
    const libraries = org.family.filter((e) => e.group === "open-source");
    expect(libraries.map((e) => e.name)).toEqual(["Krizaka UI", "Krizaka Java", "Krizaka TypeScript", "Krizaka Rust"]);
    for (const l of libraries) expect(l.name).toBe(`Krizaka ${l.short}`);
  });

  it("is a system of the family: `kridoc` is an entry the architecture tool can extend (krizaka-internal#3561)", () => {
    expect(familyEntry("kridoc")).toMatchObject({
      group: "products",
      status: "development",
      url: "https://www.kridoc.com",
    });
  });

  it("agrees with the products and sites lists: same names, same addresses", () => {
    for (const p of org.products) expect([familyEntry(p.id).name, familyEntry(p.id).url]).toEqual([p.name, p.url]);
    for (const s of org.sites.filter((s) => s.id !== "krizaka")) {
      expect([familyEntry(s.id).name, familyEntry(s.id).url]).toEqual([s.name, s.url]);
    }
  });

  it("lists each entry once, in reading order (group, then order inside it)", () => {
    const ids = org.family.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const order = ["krizaka", "products", "open-source", "github"];
    const groups = org.family.map((e) => order.indexOf(e.group));
    expect(groups).toEqual([...groups].sort((a, b) => a - b));
  });

  it("refuses an unknown id", () => {
    expect(() => familyName("krizaka-ts")).toThrow(/Unknown/);
  });

  it("still names a private member for its own site, and lists it nowhere", () => {
    expect(familyName("lab")).toBe("Krizaka Lab");
    expect(() => familyEntry("lab")).toThrow(/Unknown/);
  });
});

// The one family table (krizaka-internal#3913): every list is a filter of it.
describe("the family table", () => {
  const publicRows = family.filter((m) => m.visibility === "public");

  it("is exported, one row per id", () => {
    expect(new Set(family.map((m) => m.id)).size).toBe(family.length);
  });

  it("computes `products` from it", () => {
    const expected = publicRows
      .filter((m) => m.kind === "product")
      .map((m) => [m.id, m.name, m.status, m.urls.site, m.urls.repo]);
    expect(org.products.map((p) => [p.id, p.name, p.status, p.url, p.repo])).toEqual(expected);
  });

  it("computes `sites` from it: a live site with a bird", () => {
    const expected = publicRows.filter((m) => m.urls.siteLive && m.mascot && m.kind !== "github").map((m) => m.id);
    expect(org.sites.map((s) => s.id)).toEqual(expected);
    for (const s of org.sites) expect(s.url).toBe(family.find((m) => m.id === s.id)?.urls.site);
  });

  it("computes the family groups from it", () => {
    expect(org.family.map((e) => e.id)).toEqual(publicRows.map((m) => m.id));
  });

  it("computes `brands` from it: the public products", () => {
    expect(brands.map((b) => b.id)).toEqual(publicRows.filter((m) => m.kind === "product").map((m) => m.id));
  });

  it("publishes the public rows only, as `members`", () => {
    expect(org.members).toEqual(publicRows);
  });

  it("gives Kridoc one kind: a product, in the products group, brand and site", () => {
    expect(family.filter((m) => m.id === "kridoc").map((m) => m.kind)).toEqual(["product"]);
    expect(familyEntry("kridoc").group).toBe("products");
    expect(brands.find((b) => b.id === "kridoc")?.kind).toBe("product");
    expect(org.sites.find((s) => s.id === "kridoc")?.kind).toBe("product");
  });

  it("has Krizaka Rust: open source, in development, its site is the link and its repository the source (krizaka-internal#4114)", () => {
    const rust = family.find((m) => m.id === "rust");
    expect(rust).toMatchObject({ kind: "library", group: "open-source", status: "development", visibility: "public" });
    expect(rust?.urls).toMatchObject({
      site: "https://rust.krizaka.com",
      siteLive: true,
      repo: "https://github.com/krizaka/krizaka-rust",
    });
    expect(familyEntry("rust").url).toBe("https://rust.krizaka.com");
    expect(familyEntry("rust").repo).toBe("https://github.com/krizaka/krizaka-rust");
    expect(org.sites.map((s) => s.id)).not.toContain("rust");
  });

  // krizaka-internal#8166: agents.krizaka.com answers since 2026-12-25; the lab is parked.
  it("lists Krizaka Agents with its site and no repository, and not the lab", () => {
    const ids = org.members.map((m) => m.id);
    expect(ids).toContain("agents");
    expect(ids).not.toContain("lab");
    expect(familyEntry("agents")).toMatchObject({
      name: "Krizaka Agents",
      group: "products",
      url: "https://agents.krizaka.com",
      repo: null,
    });
    // Its footer selection (`footer.sites.lab`, krizaka-internal#3563) is the one key a private member has: a selection, not a view.
    const { sites: _selections, ...footer } = org.footer;
    expect(JSON.stringify({ ...org, footer })).not.toMatch(/Krizaka Lab|krizaka-lab|lab\.krizaka/);
  });

  it("says Krizaka Agents is a method: in the family, never among the products or the brands", () => {
    expect(family.find((m) => m.id === "agents")?.kind).toBe("method");
    for (const list of [org.products, org.sites, brands]) expect(list.map((x) => x.id)).not.toContain("agents");
  });

  it("claims nothing a member does not do: no registry denied, no open build, no filing (krizaka-internal#8166)", () => {
    const untrue =
      /registre|registry|à la vue de tous|in the open|open[- ]source|classés|retrouvables|\bfiled\b|findable/i;
    for (const m of org.members)
      for (const line of [m.words.line.fr, m.words.line.en]) expect(line, m.id).not.toMatch(untrue);
    const lineOf = (id: string) => org.members.find((m) => m.id === id)?.words.line;
    expect(lineOf("krizaka")).toEqual({
      fr: "Technologies Krizaka : des logiciels pour les entreprises d'ici.",
      en: "Technologies Krizaka: software for local businesses.",
    });
    expect(lineOf("kridoc")).toEqual({
      fr: "Kridoc : les documents que vos clients vous confient, gardés au Canada.",
      en: "Kridoc: the documents your clients entrust to you, kept in Canada.",
    });
    expect(lineOf("agents")).toEqual({
      fr: "Krizaka Agents : la méthode avec laquelle nos produits sont faits.",
      en: "Krizaka Agents: the method our products are built with.",
    });
  });

  it("names no registry in Krizaka Java's sentence, in either language", () => {
    const java = family.find((m) => m.id === "java")?.words.line;
    expect(java).toEqual({
      fr: "Briques Spring Boot des services Krizaka.",
      en: "Spring Boot building blocks for Krizaka services.",
    });
    expect(`${java?.fr} ${java?.en}`).not.toMatch(/regist|maven|github|npm/i);
  });

  it("requires a bird of every member whose site is live, and the date of a release", () => {
    for (const m of family) {
      // Rust and Krizaka Agents have no bird: their site is a link, not an entry of org.sites (which needs a bird).
      if (m.urls.siteLive && m.kind !== "github" && !["rust", "agents"].includes(m.id))
        expect(m.mascot, m.id).toBeDefined();
      if (m.status === "released" && m.kind === "product") expect(m.releasedAt, m.id).toBeDefined();
    }
  });

  it("validates against the JSON Schema, and refuses a private row", () => {
    const validate = new Ajv2020({ strict: false, allErrors: true }).compile(orgSchema);
    expect(validate(JSON.parse(JSON.stringify(org))), JSON.stringify(validate.errors)).toBe(true);
    const lab = family.find((m) => m.id === "lab");
    expect(validate({ ...org, members: [...org.members, lab] })).toBe(false);
  });
});

describe("the home of a member (krizaka-internal#4214)", () => {
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(orgSchema);
  const t = (s: string) => ({ fr: `${s} (fr)`, en: s });
  const step = (state: string) => ({ text: t("step"), state });
  const home = { audience: t("A reader"), steps: [step("built")], action: { kind: "contact" } };
  const withHome = (id: string, h: unknown) =>
    ({ ...org, members: org.members.map((m) => (m.id === id ? { ...m, home: h } : m)) }) as unknown;

  it("stays optional: the data carries none yet, and still validates", () => {
    expect(org.members.some((m) => "home" in m)).toBe(false);
    expect(validate(org)).toBe(true);
  });

  it("accepts a complete home on a product and a library", () => {
    expect(validate(withHome("verikora", home)), JSON.stringify(validate.errors)).toBe(true);
    expect(
      validate(withHome("ui", { audience: t("x"), action: { kind: "install", install: "pnpm add @krizaka/ui" } })),
    ).toBe(true);
    expect(
      validate(withHome("ui", { ...home, proofs: [{ kind: "source", ref: "https://github.com/krizaka/krizaka-ui" }] })),
    ).toBe(true);
  });

  it("needs both languages in every text", () => {
    expect(validate(withHome("verikora", { ...home, audience: { fr: "x" } }))).toBe(false);
    expect(validate(withHome("verikora", { ...home, audience: { fr: "x", en: "" } }))).toBe(false);
    expect(validate(withHome("verikora", { ...home, steps: [{ text: { en: "x" }, state: "built" }] }))).toBe(false);
  });

  it("caps the audience at 120 characters, in each language", () => {
    const ok = "a".repeat(120);
    expect(validate(withHome("verikora", { ...home, audience: { fr: ok, en: ok } }))).toBe(true);
    expect(validate(withHome("verikora", { ...home, audience: { fr: ok + "a", en: ok } }))).toBe(false);
    expect(validate(withHome("verikora", { ...home, audience: { fr: ok, en: ok + "a" } }))).toBe(false);
  });

  it("allows at most 3 steps, each in a known state", () => {
    const steps = (n: number) => Array.from({ length: n }, () => step("planned"));
    expect(validate(withHome("verikora", { ...home, steps: steps(3) }))).toBe(true);
    expect(validate(withHome("verikora", { ...home, steps: steps(4) }))).toBe(false);
    for (const state of ["built", "building", "planned"])
      expect(validate(withHome("verikora", { ...home, steps: [step(state)] })), state).toBe(true);
    expect(validate(withHome("verikora", { ...home, steps: [step("done")] }))).toBe(false);
  });

  it("requires steps for a product, not for a library", () => {
    const { steps: _steps, ...bare } = home;
    for (const id of ["sovkora", "verikora", "folioviv", "kridoc", "agents"])
      expect(validate(withHome(id, bare)), id).toBe(false);
    expect(validate(withHome("ts", bare))).toBe(true);
  });

  it("requires install on an install action, and only knows the five kinds", () => {
    expect(validate(withHome("ts", { ...home, action: { kind: "install" } }))).toBe(false);
    expect(validate(withHome("ts", { ...home, action: { kind: "install", install: "pnpm add x" } }))).toBe(true);
    for (const kind of ["contact", "guide", "post", "read"])
      expect(validate(withHome("ts", { ...home, action: { kind } })), kind).toBe(true);
    expect(validate(withHome("ts", { ...home, action: { kind: "signup" } }))).toBe(false);
  });

  it("needs an audience and an action, knows only its proof kinds, and no stray field", () => {
    expect(validate(withHome("ts", { action: home.action }))).toBe(false);
    expect(validate(withHome("ts", { audience: home.audience }))).toBe(false);
    expect(validate(withHome("ts", { ...home, proofs: [{ kind: "badge", ref: "x" }] }))).toBe(false);
    expect(validate(withHome("ts", { ...home, price: "free" }))).toBe(false);
  });
});
