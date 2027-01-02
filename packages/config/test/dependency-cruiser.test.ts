import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { coveredDomains, domainMessage, MISSING_FUNCTION, refusedPattern, ruleName } from "../covered-domains.cjs";
import { runKnownViolations } from "../ratchet/known-violations.js";

const require = createRequire(import.meta.url);
const SHARED = fileURLToPath(new URL("../dependency-cruiser.cjs", import.meta.url));
const DEPCRUISE = fileURLToPath(
  new URL("../node_modules/dependency-cruiser/bin/dependency-cruiser.mjs", import.meta.url),
);
const shared = require(SHARED) as {
  forbidden: { name: string }[];
  withOptions: (o: { exemptFrom: string[] }) => unknown;
};

/** The Krizaka facade of a domain: a package that wraps the library. */
const facadeOf = (home: string) => home;
/** A package an app may import to reach a refused entry: `date-fns*` → `date-fns-tz`, `@tanstack/*` → `@tanstack/react-query`. */
const sampleOf = (entry: string) =>
  entry.endsWith("/*") ? `${entry.slice(0, -1)}sample` : entry.endsWith("*") ? `${entry.slice(0, -1)}-sample` : entry;

let root: string;
const write = (path: string, content: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};
const pkg = (name: string, main: string, extra: Record<string, unknown> = {}) => {
  write(`node_modules/${name}/package.json`, JSON.stringify({ name, version: "1.0.0", main: "index.js", ...extra }));
  write(`node_modules/${name}/index.js`, main);
};
const config = (extra = "") =>
  write(".dependency-cruiser.cjs", `module.exports = { extends: ${JSON.stringify(SHARED)}, forbidden: [] };\n${extra}`);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "krizaka-depcruise-"));
  write("package.json", JSON.stringify({ name: "fixture-app", version: "1.0.0", dependencies: {} }));
  config();
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  const spawned = cruises;
  cruises = 0;
  expect(spawned, "cruises spawned by this test").toBeLessThanOrEqual(MAX_CRUISES_PER_TEST);
});

// `err-long` (with the comment of the rule) sets the exit code; `json` lists the violations
// Each cruise is a node process (seconds under CI load): a test spawns a bounded number of them (guard of krizaka-ts#288).
const MAX_CRUISES_PER_TEST = 3;
let cruises = 0;
const cruise = (output = "json", targets = ["app"], configFile = ".dependency-cruiser.cjs", extra: string[] = []) => {
  cruises += 1;
  return spawnSync(
    process.execPath,
    [DEPCRUISE, ...targets, "--config", configFile, "--output-type", output, ...extra],
    { cwd: root, encoding: "utf8" },
  );
};
const violationsOf = (run = cruise()) =>
  (JSON.parse(run.stdout).summary.violations as { from: string; to: string; rule: { name: string } }[]).map((v) => [
    v.from,
    v.rule.name,
    v.to,
  ]);

describe("the covered-domains map", () => {
  it("names, for every domain, a Krizaka home and what is refused", () => {
    expect(coveredDomains.map((d) => d.id)).toEqual(["dates", "i18n", "query", "icons", "ui", "page-audit", "storage"]);
    for (const domain of coveredDomains) {
      expect(domain.home).toMatch(/^@krizaka\//);
      expect(domain.use).toContain(domain.home);
      expect(domain.refused.length).toBeGreaterThan(0);
      expect(domain.refused.some((entry) => entry.startsWith("@krizaka/"))).toBe(false);
    }
    const refused = coveredDomains.flatMap((d) => d.refused);
    expect(refused).toEqual(
      expect.arrayContaining([
        "date-fns*",
        "dayjs",
        "luxon",
        "moment",
        "@tanstack/*",
        "lucide-react",
        "react-icons",
        "@heroicons/*",
        "@radix-ui/*",
      ]),
    );
    expect(new Set(refused).size).toBe(refused.length); // one entry, one home
  });

  it("says the Krizaka home and « missing function? add it to the package first »", () => {
    const dates = coveredDomains.find((d) => d.id === "dates")!;
    expect(domainMessage(dates)).toContain("@krizaka/intl");
    expect(domainMessage(dates)).toContain("@krizaka/time");
    expect(MISSING_FUNCTION).toBe("Missing function? add it to the package first.");
    for (const domain of coveredDomains) expect(domainMessage(domain)).toContain(`${domain.home}`);
    for (const domain of coveredDomains)
      expect(domainMessage(domain)).toMatch(/Missing function\? add it to the package first\.$/);
  });

  it("matches a package, its subpaths, a prefix and a scope — never a local folder of the same name", () => {
    const test = (entry: string, path: string) => new RegExp(refusedPattern(entry)).test(path);
    expect(test("dayjs", "node_modules/dayjs/index.js")).toBe(true);
    expect(test("dayjs", "dayjs/plugin/utc")).toBe(true);
    expect(test("dayjs", "node_modules/.pnpm/dayjs@1.0.0/node_modules/dayjs/esm/index.js")).toBe(true);
    expect(test("dayjs", "app/dayjs/index.ts")).toBe(false);
    expect(test("dayjs", "node_modules/dayjs-like/index.js")).toBe(false);
    expect(test("date-fns*", "node_modules/date-fns-tz/index.js")).toBe(true);
    expect(test("@tanstack/*", "node_modules/@tanstack/react-query/build/index.js")).toBe(true);
    expect(test("@tanstack/*", "@tanstack/react-query")).toBe(true);
  });
});

describe("@krizaka/config/dependency-cruiser", () => {
  it("is one krizaka-first rule per domain of the map, then cycles, unresolvable imports and dev dependencies", () => {
    expect(shared.forbidden.map((rule) => rule.name)).toEqual([
      ...coveredDomains.map((d) => ruleName(d)),
      "no-circular",
      "not-to-unresolvable",
      "not-to-dev-dep",
    ]);
    expect(Object.keys(shared)).toEqual(["forbidden", "options"]); // dependency-cruiser validates the keys
  });

  for (const domain of coveredDomains) {
    describe(`krizaka-first-${domain.id}`, () => {
      const home = facadeOf(domain.home);
      const refusedSamples = domain.refused.map(sampleOf);
      beforeEach(() => {
        // the facade wraps every refused library: its own import is allowed
        for (const sample of refusedSamples) pkg(sample, "exports.x = 1;\n");
        pkg(
          home,
          refusedSamples.map((sample) => `require(${JSON.stringify(sample)});`).join("\n") + "\nexports.x = 1;\n",
        );
        write("app/ok.js", `module.exports = require(${JSON.stringify(home)});\n`);
      });

      it("lets an app use the Krizaka home, whose own import of the library is allowed", () => {
        const report = JSON.parse(cruise().stdout) as { summary: { error: number; violations: unknown[] } };
        expect(report.summary.error).toBe(0);
        expect(report.summary.violations).toEqual([]);
      });

      it("refuses an app importing each refused library directly, and the message names the Krizaka home", () => {
        refusedSamples.forEach((sample, i) =>
          write(`app/direct-${i}.js`, `module.exports = require(${JSON.stringify(sample)});\n`),
        );
        // ONE cruise: the json report carries the exit-code count (summary.error) and each rule's comment (the message), so a
        // second err-long cruise is not needed (it doubled the time of this test, the timeout of krizaka-ts#288).
        const report = JSON.parse(cruise().stdout) as {
          summary: { error: number; violations: { from: string; rule: { name: string; comment?: string } }[] };
        };
        expect(report.summary.error).toBe(refusedSamples.length);
        expect(report.summary.violations.map((v) => [v.from, v.rule.name]).sort()).toEqual(
          refusedSamples.map((_, i) => [`app/direct-${i}.js`, ruleName(domain)]).sort(),
        );
        // the json report names the rule only; err-long prints the rule's comment, which the shared preset holds.
        const rule = (shared.forbidden as { name: string; comment?: string }[]).find(
          (r) => r.name === ruleName(domain),
        );
        const text = (rule?.comment ?? "").replace(/\s+/g, " ");
        expect(text).toContain(domain.home);
        expect(text).toContain("Missing function? add it to the package first.");
      });

      it("refuses it even when the app does not declare the library (a transitive package, unresolved)", () => {
        write(
          "app/ghost.js",
          `module.exports = require(${JSON.stringify(sampleOf(domain.refused[0]!).replace(/$/, "/ghost"))});\n`,
        );
        expect(violationsOf().map(([, rule]) => rule)).toContain(ruleName(domain));
      });
    });
  }

  it("exempts the Krizaka packages of a monorepo, by option: the facade wraps the library", () => {
    pkg("@tanstack/react-query", "exports.useQuery = () => null;\n");
    write("packages/query/src/index.js", `module.exports = require("@tanstack/react-query");\n`);
    write("apps/web/page.js", `module.exports = require("@tanstack/react-query");\n`);
    const targets = ["packages", "apps"];
    expect(
      violationsOf(cruise("json", targets))
        .map(([from]) => from)
        .sort(),
    ).toEqual(["apps/web/page.js", "packages/query/src/index.js"]);
    write(
      ".dependency-cruiser.mono.cjs",
      `module.exports = require(${JSON.stringify(SHARED)}).withOptions({ exemptFrom: ["(^|/)packages/"] });\n`,
    );
    const run = cruise("json", targets, ".dependency-cruiser.mono.cjs");
    expect(violationsOf(run).map(([from]) => from)).toEqual(["apps/web/page.js"]);
  });

  it("fails on a cycle, on an unresolvable import and on a dev dependency in production code", () => {
    write("app/a.js", `module.exports = require("./b");\n`);
    write("app/b.js", `module.exports = require("./a");\n`);
    write("app/missing.js", `module.exports = require("./nowhere");\n`);
    pkg("left-pad", "exports.x = 1;\n");
    write(
      "package.json",
      JSON.stringify({ name: "fixture-app", version: "1.0.0", devDependencies: { "left-pad": "1.0.0" } }),
    );
    write("app/dev.js", `module.exports = require("left-pad");\n`);
    write("app/dev.test.js", `module.exports = require("left-pad");\n`);
    expect(cruise("err").status).toBeGreaterThan(0);
    const found = violationsOf();
    const rules = (name: string) =>
      found
        .filter(([, rule]) => rule === name)
        .map(([from]) => from)
        .sort();
    expect(rules("no-circular")).toHaveLength(1); // the cycle, once
    expect(["app/a.js", "app/b.js"]).toContain(rules("no-circular")[0]);
    expect(rules("not-to-unresolvable")).toEqual(["app/missing.js"]);
    expect(rules("not-to-dev-dep")).toEqual(["app/dev.js"]);
  });

  it("lets production code import a peer dependency that is also a devDependency: the consumer installs it", () => {
    pkg("left-pad", "exports.x = 1;\n");
    write(
      "package.json",
      JSON.stringify({
        name: "fixture-lib",
        version: "1.0.0",
        peerDependencies: { "left-pad": ">=1" },
        devDependencies: { "left-pad": "1.0.0" },
      }),
    );
    write("app/peer.js", `module.exports = require("left-pad");\n`);
    expect(cruise("err").status).toBe(0);
    expect(violationsOf()).toEqual([]);
  });

  it("is quiet on a clean app", () => {
    write("app/a.js", `module.exports = require("./b");\n`);
    write("app/b.js", `module.exports = 1;\n`);
    expect(cruise("err").status).toBe(0);
  });
});

describe("the layers of the standard", () => {
  /** A module that imports each of these. */
  const imports = (path: string, ...targets: string[]) =>
    write(path, targets.map((target) => `require(${JSON.stringify(target)});`).join("\n") + "\nexports.x = 1;\n");
  const NONE = { empty: "this fixture has none" };
  const ALL_EMPTY = { domain: NONE, application: NONE, ports: NONE, persistence: NONE, adapters: NONE, entry: NONE };
  const layers = (declared: unknown) =>
    write(
      ".dependency-cruiser.cjs",
      `module.exports = require(${JSON.stringify(SHARED)}).withOptions({ layers: ${JSON.stringify(declared)} });\n`,
    );
  const layerViolations = () => violationsOf().filter(([, rule]) => rule?.startsWith("layer-"));
  const check = () => runKnownViolations("check", { cwd: root, targets: ["app"] });

  it("a repository that declares no layer gets none of these rules", () => {
    expect(shared.forbidden.filter((rule) => rule.name.startsWith("layer-"))).toEqual([]);
  });

  it("a domain file that imports the database is refused", () => {
    layers({});
    for (const name of ["drizzle-orm", "react", "axios", "zod"]) pkg(name, "exports.x = 1;\n");
    pkg("next", "", { exports: { "./server": "./server.js" } });
    write("node_modules/next/server.js", "exports.x = 1;\n");
    imports("app/env.js");
    imports("app/domain/money.js", "zod");
    imports("app/domain/price.js", "drizzle-orm", "next/server", "react", "axios", "node:http", "../env", "./money");
    expect(layerViolations().sort()).toEqual(
      ["app/env.js", "http", "node_modules/axios/index.js", "node_modules/drizzle-orm/index.js"]
        .concat(["node_modules/next/server.js", "node_modules/react/index.js"])
        .map((to) => ["app/domain/price.js", "layer-domain-is-pure", to]),
    );
  });

  it("a service that imports an adapter, SQL or a web type is refused, and a port passes", () => {
    layers({});
    pkg("pg", "exports.x = 1;\n");
    pkg("next", "exports.x = 1;\n");
    imports("app/invoices/rules.js");
    imports("app/invoices/ports.js", "./rules");
    imports("app/invoices/store.js", "./ports", "pg");
    imports("app/invoices/service.js", "./rules", "./ports", "./store", "pg", "next");
    expect(layerViolations().sort()).toEqual([
      ["app/invoices/service.js", "layer-application-uses-ports", "app/invoices/store.js"],
      ["app/invoices/service.js", "layer-application-uses-ports", "node_modules/next/index.js"],
      ["app/invoices/service.js", "layer-application-uses-ports", "node_modules/pg/index.js"],
    ]);
  });

  it("a port that imports an adapter, and an adapter that imports a route, are refused", () => {
    layers({});
    imports("app/orders/route.js");
    imports("app/orders/adapter.js", "./route");
    imports("app/orders/store.js", "./route");
    imports("app/orders/ports.js", "./adapter", "./store");
    expect(layerViolations().sort()).toEqual([
      ["app/orders/adapter.js", "layer-adapter-knows-no-route", "app/orders/route.js"],
      ["app/orders/ports.js", "layer-ports-know-no-adapter", "app/orders/adapter.js"],
      ["app/orders/ports.js", "layer-ports-know-no-adapter", "app/orders/store.js"],
      ["app/orders/store.js", "layer-persistence-knows-no-route", "app/orders/route.js"],
    ]);
  });

  it("the inside of another adapter or feature is refused, its index and one's own inside pass", () => {
    layers({ adapters: ["^app/(adapters)/"], features: ["^app/features/"] });
    for (const place of ["app/adapters", "app/features"]) {
      imports(`${place}/mail/inside.js`);
      imports(`${place}/mail/index.js`, "./inside");
      imports(`${place}/stripe/index.js`, "../mail", "../mail/inside");
    }
    imports("app/adapters/flat.js", "./mail", "./mail/inside");
    expect(layerViolations().sort()).toEqual([
      ["app/adapters/flat.js", "layer-adapter-inside-is-private", "app/adapters/mail/inside.js"],
      ["app/adapters/stripe/index.js", "layer-adapter-inside-is-private", "app/adapters/mail/inside.js"],
      ["app/features/stripe/index.js", "layer-feature-inside-is-private", "app/features/mail/inside.js"],
    ]);
  });

  it("with the usual names too, one's own inside passes and the inside of a neighbour is refused, persistence included", () => {
    layers({ features: ["^(app/)?features"] });
    imports("app/adapters/mail/client.js");
    imports("app/adapters/mail/send.js", "./client");
    imports("app/adapters/mail/index.js", "./client");
    imports("app/stores/users/query.js");
    imports("app/stores/users/rows.js", "./query", "../orders/query");
    imports("app/stores/orders/query.js", "../../adapters/mail/client", "../../adapters/mail");
    imports("app/adapters/stripe/pay.js", "../../stores/users/query");
    imports("app/features/a/own.js");
    imports("app/features/a/x.js", "./own");
    imports("app/features/b/x.js", "../a/own");
    expect(layerViolations().sort()).toEqual([
      ["app/adapters/stripe/pay.js", "layer-adapter-inside-is-private", "app/stores/users/query.js"],
      ["app/features/b/x.js", "layer-feature-inside-is-private", "app/features/a/own.js"],
      ["app/stores/orders/query.js", "layer-adapter-inside-is-private", "app/adapters/mail/client.js"],
    ]);
  });

  it("a page, a component and a table of addresses are not taken for a layer by their name", () => {
    layers({});
    for (const name of ["next", "react"]) pkg(name, "exports.x = 1;\n");
    for (const page of ["app/services/page.js", "app/rules/page.js", "app/api/rules/route.js"])
      imports(page, "next", "react");
    write("app/components/terms-of-service.jsx", `require("react");\n`);
    write("app/components/password-rules.jsx", `require("react");\n`);
    write("app/components/store/card.jsx", `require("react");\n`);
    write("app/shop/page.js", `require("../components/store/card.jsx");\n`);
    imports("app/lib/routes.js");
    imports("app/lib/adapters/mail.js", "../routes");
    expect(layerViolations()).toEqual([]);
  });

  it("an adapter in a service's folder is seen, and so is a route named like a test folder or an action", () => {
    layers({});
    for (const name of ["pg", "redis", "@krizaka/ui"]) pkg(name, "exports.x = 1;\n");
    imports("app/services/user-repository.js", "pg");
    imports("app/services/users.js", "./user-repository");
    imports("app/stories/page.js", "pg");
    imports("app/orders/actions.js", "pg");
    imports("app/orders/rules.js", "redis", "@krizaka/ui");
    expect(layerViolations().sort()).toEqual([
      ["app/orders/actions.js", "layer-entry-calls-the-application", "node_modules/pg/index.js"],
      ["app/orders/rules.js", "layer-domain-is-pure", "node_modules/@krizaka/ui/index.js"],
      ["app/orders/rules.js", "layer-domain-is-pure", "node_modules/redis/index.js"],
      ["app/services/users.js", "layer-application-uses-ports", "app/services/user-repository.js"],
      ["app/stories/page.js", "layer-entry-calls-the-application", "node_modules/pg/index.js"],
    ]);
  });

  it("a store inside an adapter's folder may import that folder", () => {
    layers({});
    for (const folder of ["postgres", "persistence", "mail"]) imports(`app/adapters/${folder}/client.js`);
    imports("app/adapters/postgres/store.js", "./client", "../mail/client");
    imports("app/adapters/postgres/user-repository.js", "./client");
    imports("app/adapters/persistence/orders.js", "./client");
    expect(layerViolations()).toEqual([
      ["app/adapters/postgres/store.js", "layer-adapter-inside-is-private", "app/adapters/mail/client.js"],
    ]);
  });

  it("a file of the domain or of the ports stays one, whatever its name, for itself and for who imports it", () => {
    layers({});
    pkg("pg", "exports.x = 1;\n");
    imports("app/adapters/mail.js");
    imports("app/domain/store.js");
    imports("app/domain/db.js", "pg");
    imports("app/domain/index.js", "./store");
    imports("app/ports/invoice-store.js");
    imports("app/ports/user-repository.js", "../adapters/mail");
    imports("app/ports/index.js", "./invoice-store");
    imports("app/services/orders.js", "../ports/invoice-store", "../domain/store");
    imports("app/orders/page.js", "../domain/store", "../services/orders");
    expect(layerViolations().sort()).toEqual([
      ["app/domain/db.js", "layer-domain-is-pure", "node_modules/pg/index.js"],
      ["app/ports/user-repository.js", "layer-ports-know-no-adapter", "app/adapters/mail.js"],
    ]);
  });

  it("a route outside Next.js is an entry by its folder or by the end of its name", () => {
    layers({});
    pkg("pg", "exports.x = 1;\n");
    const routes = ["api/route", "orders.route", "route/a", "routes/b", "users.routes"].map((name) => `app/${name}.js`);
    for (const route of routes) imports(route, "pg");
    expect(layerViolations().sort()).toEqual(
      routes.map((route) => [route, "layer-entry-calls-the-application", "node_modules/pg/index.js"]),
    );
  });

  it("a place may be an alternation, each side with its last slash or without", () => {
    layers({ adapters: ["^app/out/|^app/server/out"] });
    imports("app/out/mail/client.js");
    imports("app/out/sms/send.js", "../mail/client", "../../server/out/stripe/pay");
    imports("app/server/out/stripe/pay.js");
    imports("app/server/out/stripe/index.js", "./pay");
    expect(layerViolations().sort()).toEqual([
      ["app/out/sms/send.js", "layer-adapter-inside-is-private", "app/out/mail/client.js"],
      ["app/out/sms/send.js", "layer-adapter-inside-is-private", "app/server/out/stripe/pay.js"],
    ]);
  });

  it("two places of a layer that hold one file report it once, and a repository's own layer-* rule is left alone", () => {
    pkg("pg", "exports.x = 1;\n");
    imports("app/rules/price.js", "pg");
    write(
      ".dependency-cruiser.cjs",
      `const preset = require(${JSON.stringify(SHARED)}).withOptions({ layers: ${JSON.stringify({ ...ALL_EMPTY, domain: ["^app/rules/", "price"] })} });
       const own = { name: "layer-of-mine", severity: "error", from: { path: "^nowhere/" }, to: {} };
       module.exports = { forbidden: [...preset.forbidden, own], options: preset.options };\n`,
    );
    expect(check().lines.filter((line) => line.includes("layer-"))).toEqual([
      "new: layer-domain-is-pure: app/rules/price.js -> node_modules/pg/index.js",
    ]);
  });

  it("a route with SQL is refused and a route with a service passes", () => {
    layers({});
    pkg("drizzle-orm", "exports.x = 1;\n");
    imports("app/orders/store.js");
    imports("app/orders/service.js");
    imports("app/good/route.js", "../orders/service");
    imports("app/bad/route.js", "drizzle-orm", "../orders/store");
    expect(layerViolations().sort()).toEqual([
      ["app/bad/route.js", "layer-entry-calls-the-application", "app/orders/store.js"],
      ["app/bad/route.js", "layer-entry-calls-the-application", "node_modules/drizzle-orm/index.js"],
    ]);
  });

  it("a client module that imports server code is refused", () => {
    layers({ client: ["^app/components/"] });
    pkg("server-only", "");
    pkg("@krizaka/db", "exports.x = 1;\n");
    imports("app/lib/orders/store.js");
    imports("app/components/label.js");
    imports("app/components/list.js", "server-only", "@krizaka/db", "../lib/orders/store", "./label");
    expect(layerViolations().sort()).toEqual([
      ["app/components/list.js", "layer-client-imports-no-server", "app/lib/orders/store.js"],
      ["app/components/list.js", "layer-client-imports-no-server", "node_modules/@krizaka/db/index.js"],
      ["app/components/list.js", "layer-client-imports-no-server", "node_modules/server-only/index.js"],
    ]);
  });

  it("a layer that matches nothing fails", () => {
    imports("app/rules/price.js");
    layers({ ...ALL_EMPTY, domain: ["^app/rules/", "^app/gone/"] });
    const checked = check();
    expect(checked.code).toBe(1);
    expect(checked.lines.slice(0, -1)).toEqual(["layer-domain-is-pure: ^app/gone/ matches no file"]);
    layers({ ...ALL_EMPTY, domain: { path: ["^app/gone/"], empty: "deleted in 2026, it may not come back" } });
    expect(check().code).toBe(0);
    layers({ features: ["^app/features/"] });
    expect(check().lines.map((line) => line.split(":")[0])).toEqual([
      "layer-application-uses-ports",
      "layer-ports-know-no-adapter",
      "layer-persistence-knows-no-route",
      "layer-adapter-knows-no-route",
      "layer-entry-calls-the-application",
      "layer-feature-inside-is-private",
      "A layer that matches nothing guards nothing",
    ]);
  });

  it("a repository without layers says why, and a layer that does not exist is refused", () => {
    layers({ none: "a library of pure functions" });
    imports("app/a.js");
    expect(check().code).toBe(0);
    const { withOptions } = shared as unknown as { withOptions: (o: unknown) => unknown };
    expect(() => withOptions({ layers: { none: "" } })).toThrow("the reason");
    expect(() => withOptions({ layers: { domian: [] } })).toThrow("Unknown layer domian");
    expect(() => withOptions({ layers: { domain: [] } })).toThrow("Layer domain has no place");
    expect(() => withOptions({ layers: { client: { empty: "no browser" } } })).not.toThrow();
  });

  it("the recorded breaches only shrink", () => {
    layers({ ...ALL_EMPTY, domain: ["^app/rules/"] });
    pkg("pg", "exports.x = 1;\n");
    imports("app/rules/old.js", "pg");
    const run = (command: "init" | "update") => runKnownViolations(command, { cwd: root, targets: ["app"] });
    expect(run("init").code).toBe(0);
    expect(check().code).toBe(0);
    imports("app/rules/new.js", "pg");
    expect(check().lines.join("\n")).toContain("new: layer-domain-is-pure: app/rules/new.js");
    imports("app/rules/new.js");
    imports("app/rules/old.js");
    expect(check().lines.join("\n")).toContain("fixed but still recorded: layer-domain-is-pure: app/rules/old.js");
    expect(run("update").code).toBe(0);
    expect(check().code).toBe(0);
  });
});

describe("the known violations only shrink", () => {
  const known = () =>
    JSON.parse(readFileSync(join(root, ".dependency-cruiser-known-violations.json"), "utf8")) as { from: string }[];
  const run = (command: "check" | "update" | "init") => runKnownViolations(command, { cwd: root, targets: ["app"] });
  beforeEach(() => {
    pkg("dayjs", "exports.x = 1;\n");
    pkg("lucide-react", "exports.x = 1;\n");
    write("app/old-date.js", `module.exports = require("dayjs");\n`);
    write("app/old-icon.js", `module.exports = require("lucide-react");\n`);
  });

  it("init records what is broken once; depcruise --ignore-known then passes; init never overwrites", () => {
    expect(cruise("err").status).toBe(2);
    expect(run("init").code).toBe(0);
    expect(
      known()
        .map((v) => v.from)
        .sort(),
    ).toEqual(["app/old-date.js", "app/old-icon.js"]);
    expect(
      cruise("err", ["app"], ".dependency-cruiser.cjs", ["--ignore-known", ".dependency-cruiser-known-violations.json"])
        .status,
    ).toBe(0);
    expect(run("check").code).toBe(0);
    expect(run("init").code).toBe(1);
  });

  it("refuses a new violation, and update never records it", () => {
    run("init");
    write("app/new.js", `module.exports = require("dayjs");\n`);
    expect(
      cruise("err", ["app"], ".dependency-cruiser.cjs", ["--ignore-known", ".dependency-cruiser-known-violations.json"])
        .status,
    ).toBe(1); // the new one only
    const checked = run("check");
    expect(checked.code).toBe(1);
    expect(checked.lines.join("\n")).toContain("new: krizaka-first-dates: app/new.js");
    expect(run("update").code).toBe(1);
    expect(
      known()
        .map((v) => v.from)
        .sort(),
    ).toEqual(["app/old-date.js", "app/old-icon.js"]);
  });

  it("a fixed violation must leave the file: check fails until update lowers it", () => {
    run("init");
    writeFileSync(join(root, "app/old-icon.js"), "module.exports = 1;\n");
    const checked = run("check");
    expect(checked.code).toBe(1);
    expect(checked.lines.join("\n")).toContain("fixed but still recorded");
    expect(run("update").code).toBe(0);
    expect(known().map((v) => v.from)).toEqual(["app/old-date.js"]);
    expect(run("check").code).toBe(0);
  });

  it("records a cycle, and tells one cycle from another", () => {
    rmSync(join(root, "app/old-date.js"));
    rmSync(join(root, "app/old-icon.js"));
    write("app/a.js", `module.exports = require("./b");\n`);
    write("app/b.js", `module.exports = require("./a");\n`);
    expect(run("init").code).toBe(0);
    expect(run("check").code).toBe(0);
    write("app/c.js", `module.exports = require("./d");\n`);
    write("app/d.js", `module.exports = require("./c");\n`);
    expect(run("check").code).toBe(1);
  });
});
