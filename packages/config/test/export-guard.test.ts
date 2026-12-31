import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, it } from "vitest";

import { checkExport, formatFinding } from "../export-guard/export-guard.js";

const BIN = fileURLToPath(new URL("../bin/krizaka-export-guard.mjs", import.meta.url));
const policy = {
  codeNames: ["formername", "olderalias"],
  allowedAmounts: ["49 $"],
  licence: "FSL-1.1-ALv2",
  status: "development",
};
const page = (path: string, body: string) => [{ path, content: `<main>\n${body}\n</main>` }];
const rules = (path: string, body: string) => checkExport(page(path, body), policy).map((f) => f.rule);

describe("export guard", () => {
  it("refuses a sign-in link or word", () => {
    assert.deepEqual(rules("fr/index.html", '<a href="/fr/sign-in">x</a>'), ["sign-in"]);
    assert.deepEqual(rules("fr/index.html", "<a>Se connecter</a>"), ["sign-in"]);
    assert.deepEqual(rules("en/index.html", "<a>Sign in</a>"), ["sign-in"]);
  });
  it("refuses a dev. host", () => {
    assert.deepEqual(rules("index.html", '<a href="https://dev.verikora.com/fr">x</a>'), ["dev-host"]);
  });
  it("refuses a retired code name, any case", () => {
    assert.deepEqual(rules("index.html", "<p>Welcome to Formername</p>"), ["code-name"]);
  });
  it("refuses an e-mail outside /privacy, accepts it on /privacy", () => {
    assert.deepEqual(rules("fr/contact/index.html", "<p>a@b.com</p>"), ["email"]);
    assert.deepEqual(rules("fr/privacy/index.html", "<p>privacy@b.com</p>"), []);
  });
  it("refuses an amount outside the allowed list", () => {
    assert.deepEqual(rules("fr/pricing/index.html", "<p>99 $</p>"), ["amount"]);
    assert.deepEqual(rules("fr/pricing/index.html", "<p>49&nbsp;$</p>".replace("&nbsp;", " ")), []);
  });
  it("refuses « Bientôt » / « Soon » on an offer", () => {
    assert.deepEqual(rules("fr/pricing/index.html", "<p>Bientôt disponible</p>"), ["soon"]);
    assert.deepEqual(rules("en/pricing/index.html", "<p>Available soon</p>"), ["soon"]);
    assert.deepEqual(rules("en/index.html", "<p>Soon</p>"), []);
  });
  it("refuses a licence name other than the repo's", () => {
    assert.deepEqual(rules("index.html", "<p>Licence MIT</p>"), ["licence"]);
    assert.deepEqual(rules("index.html", "<p>Licence FSL-1.1-ALv2</p>"), []);
  });
  it("refuses a status word different from the product's", () => {
    assert.deepEqual(rules("fr/index.html", "<span>Bientôt</span>"), ["status"]);
    assert.deepEqual(rules("en/index.html", "<span>Coming soon</span>"), ["status"]);
    assert.deepEqual(rules("fr/index.html", "<span>En développement</span>"), []);
  });
  it("passes a clean export", () => {
    const files = [
      ...page("fr/index.html", "<h1>Verikora</h1><span>En développement</span><p>FSL-1.1-ALv2</p>"),
      ...page("fr/pricing/index.html", "<p>49 $</p>"),
      ...page("fr/privacy/index.html", "<a href='mailto:privacy@krizaka.com'>privacy@krizaka.com</a>"),
    ];
    assert.deepEqual(checkExport(files, policy), []);
  });
  it("formats a finding as file:line rule message", () => {
    const [f] = checkExport(page("a.html", "<a>Sign in</a>"), policy);
    assert.match(formatFinding(f!), /^a\.html:2 sign-in /);
  });
});

describe("krizaka-export-guard CLI", () => {
  const run = (html: string, extra: string[] = []) => {
    const dir = mkdtempSync(join(tmpdir(), "export-"));
    mkdirSync(dirname(join(dir, "out/fr/index.html")), { recursive: true });
    writeFileSync(join(dir, "out/fr/index.html"), html);
    return spawnSync(
      "node",
      [BIN, "out", "--product", "verikora", "--status", "development", "--code-name", "formername", ...extra],
      { encoding: "utf8", cwd: dir },
    );
  };
  it("exits 1 with readable findings", () => {
    const r = run("<a href='/fr/sign-in'>x</a>");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /fr[/\\]index\.html:1 sign-in /);
  });
  it("exits 0 on a clean export", () => {
    assert.equal(run("<h1>Verikora</h1>").status, 0);
  });
  it("exits 2 on a folder outside the working directory", () => {
    const dir = mkdtempSync(join(tmpdir(), "export-"));
    const r = spawnSync("node", [BIN, "..", "--product", "p", "--status", "development", "--code-name", "x"], {
      encoding: "utf8",
      cwd: dir,
    });
    assert.equal(r.status, 2);
  });
  it("exits 2 without a directory", () => {
    assert.equal(spawnSync("node", [BIN], { encoding: "utf8" }).status, 2);
  });
  describe("flight and data payloads (krizaka-internal#4628)", () => {
    const flight = '1:["$","div",null,{"children":["$L2","$3","$1f"],"x":"$Sreact.fragment","y":"$undefined"}]';
    it("reads React flight references as references, not prices", () => {
      assert.deepEqual(rules("fr/index.txt", flight), []);
      assert.deepEqual(
        rules("fr/index.html", `<script>self.__next_f.push([1,${JSON.stringify(flight)}])</script>`),
        [],
      );
    });
    // React's flight client (react-client, ReactFlightClient.js, parseModelString) reads a string that starts with "$":
    // "$$..." is an escaped literal, "$<hex>[:path]" a chunk reference with an optional property path, and "$<letter>..."
    // a typed value ("$L" lazy, "$@" promise, "$F" server reference, "$S" symbol, "$D" date, "$n" bigint, "$Q" map,
    // "$W" set, "$B" blob, "$K" form data, "$I" / "$-" / "$N" numbers, "$undefined"). None carries a space.
    it("ignores a reference with a path and every prefix form", () => {
      const refs = [
        "$25:props:a:b",
        "$25:props:org:footer:sites:0:href",
        "$L3",
        "$1",
        "$18",
        "$@4",
        "$F5",
        "$Sreact.fragment",
        "$D2024-01-02T00:00:00.000Z",
        "$n123",
        "$Q6",
        "$W7",
        "$B8",
        "$K9",
        "$I",
        "$-Infinity",
        "$NaN",
        "$undefined",
      ];
      const payload = `4:${JSON.stringify(refs)}`;
      assert.deepEqual(rules("fr/index.txt", payload), []);
      assert.deepEqual(
        rules("fr/index.html", `<script>self.__next_f.push([1,${JSON.stringify(payload)}])</script>`),
        [],
      );
    });
    it("still refuses a price that only looks like a reference", () => {
      assert.deepEqual(rules("fr/pricing/index.txt", '3:["$12.50","$12 par mois"]'), ["amount", "amount"]);
      assert.deepEqual(rules("fr/pricing/index.txt", '3:["$$12"]'), ["amount"]);
    });
    it("accepts the licence of the org catalogue in a data payload", () => {
      assert.deepEqual(rules("fr/index.txt", '2:{"name":"@krizaka/ui","license":"Apache-2.0"}'), []);
    });
    it("still refuses a visible product licence line", () => {
      assert.deepEqual(rules("fr/index.html", "<p>Licence Apache-2.0</p>"), ["licence"]);
    });
    it("still refuses a visible amount outside the allowed list, even next to a payload", () => {
      assert.deepEqual(rules("fr/pricing/index.html", "<p>$12</p>"), ["amount"]);
      assert.deepEqual(rules("fr/pricing/index.txt", '3:["$","p",null,{"children":"12 $"}]'), ["amount"]);
    });
  });

  describe("demo data marker", () => {
    const labelled = "<section data-demo><p>Example</p><ul><li>1 120,00 $</li></ul></section>";
    it("skips an amount inside a data-demo subtree that shows the example label", () => {
      assert.deepEqual(rules("index.html", labelled), []);
      assert.deepEqual(
        rules("index.html", '<div data-demo="true"><h3>Exemple de facture</h3><b>2 400 $ CAD</b></div>'),
        [],
      );
    });
    it("refuses the same amount outside the subtree", () => {
      assert.deepEqual(rules("index.html", `${labelled}<p>1 120,00 $</p>`), ["amount"]);
      assert.deepEqual(rules("index.html", "<div data-demo><span>Example</span></div><i>5 $</i>"), ["amount"]);
    });
    it("refuses a data-demo subtree without the visible label, amounts included", () => {
      assert.deepEqual(rules("index.html", "<div data-demo><p>1 120,00 $</p></div>"), ["demo-label", "amount"]);
      assert.deepEqual(rules("index.html", '<div data-demo><p class="example" title="example">9 $</p></div>'), [
        "demo-label",
        "amount",
      ]);
    });
    it("handles nested and void elements, comments and scripts", () => {
      const body =
        '<div data-demo><!-- <b> --><img src="a.png"><div><p>Exemple</p></div><br/><script>if (a < b) {}</script>3 $</div><u>4 $</u>';
      assert.deepEqual(rules("index.html", body), ["amount"]);
    });
    it("works on a React flight payload, where the marker is the data-demo prop", () => {
      const ok = '5:["$","div",null,{"data-demo":true,"children":[["$","p",null,{"children":"Example"}],"1 120 $"]}]';
      const bare = '5:["$","div",null,{"data-demo":true,"children":["1 120 $"]}]';
      const fake = '5:["$","div",null,{"data-demo":true,"className":"example","children":["1 120 $"]}]';
      const after = `${ok}\n6:["$","p",null,{"children":"1 120 $"}]`;
      const at = (content: string) => checkExport([{ path: "fr/index.txt", content }], policy).map((f) => f.rule);
      assert.deepEqual(at(ok), []);
      assert.deepEqual(at(bare), ["demo-label", "amount"]);
      assert.deepEqual(at(fake), ["demo-label", "amount"]);
      assert.deepEqual(at(after), ["amount"]);
    });
    it("works on the escaped payload of an inline script", () => {
      const html =
        '<script>self.__next_f.push([1,"5:[\\"$\\",\\"div\\",null,{\\"data-demo\\":true,\\"children\\":[\\"Example\\",\\"7 $\\"]}]"])</script>';
      assert.deepEqual(rules("index.html", html), []);
      assert.deepEqual(rules("index.html", html.replace("Example", "Sample")), ["demo-label", "amount"]);
    });
    it("reads attributes and malformed markup without throwing", () => {
      const labelOk = (html: string) => rules("index.html", html);
      assert.deepEqual(labelOk("<div class=a data-demo=1 title='x > y'><p>Example</p>8 $</div>"), []);
      assert.deepEqual(labelOk('<div title="a>b" DATA-DEMO>Exemple 8 $</div>'), []);
      assert.deepEqual(labelOk("<img data-demo src=a.png>6 $"), ["demo-label", "amount"]);
      assert.deepEqual(labelOk("<br data-demo/>6 $"), ["demo-label", "amount"]);
      assert.deepEqual(labelOk("<div data-demo>Examples 6 $</div>"), ["demo-label", "amount"]);
      assert.deepEqual(labelOk("<div data-demo>Example 6 $<!-- unclosed"), []);
      assert.deepEqual(labelOk("<div data-demo>Example 6 $</p></div><script>x</script><style>a{}"), []);
      assert.deepEqual(labelOk("<div data-demo title='x"), ["demo-label"]);
      assert.deepEqual(labelOk("<div data-demo>Example<div data-demo>x</div>7 $</div> <"), []);
    });
    it("reads a flight payload by structure only", () => {
      const at = (content: string) => checkExport([{ path: "a.txt", content }], policy).map((f) => f.rule);
      assert.deepEqual(at('{"x":{"data-demo":true,"children":"Example 3 $"}}}'), []);
      assert.deepEqual(at('{"data-demo":true,"title":"Example 3 $"}'), ["demo-label", "amount"]);
      assert.deepEqual(at('"data-demo":true,"children":"Example 3 $"}'), ["amount"]);
      assert.deepEqual(at('{"data-demo":true,"children":"Examples 3 $"}'), ["demo-label", "amount"]);
      assert.deepEqual(at('{"a":"x-data-demo","data-demo" 3 $}'), ["amount"]);
      assert.deepEqual(at('{"children":["Example",{"data-demo":true,"children":"3 $"}]}'), ["demo-label", "amount"]);
    });
    it("reports the demo-label finding on the line of the marker", () => {
      const found = checkExport(page("index.html", "<p>a</p>\n<div data-demo>x</div>"), policy);
      assert.deepEqual(
        found.map((f) => [f.rule, f.line]),
        [["demo-label", 3]],
      );
    });
  });
});

describe("krizaka-export-guard on a live origin (krizaka-internal#8034)", () => {
  type Answer = { status?: number; body?: string; location?: string; type?: string };
  type Run = { status: number | null; stdout: string; stderr: string; asked: string[] };

  /** A real site on a free port, and the guard run against it (not spawnSync: it would block the server). */
  async function runAgainst(
    site: Record<string, Answer>,
    args: string[],
    files: Record<string, string> = {},
  ): Promise<Run> {
    const asked: string[] = [];
    const server = createServer((request, response) => {
      const path = request.url ?? "";
      asked.push(path);
      const answer = site[path] ?? { status: 404 };
      response.writeHead(answer.status ?? 200, {
        "content-type": answer.type ?? "text/html; charset=utf-8",
        ...(answer.location ? { location: answer.location } : {}),
      });
      response.end(answer.body ?? "");
    });
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    const { port } = server.address() as AddressInfo;
    const cwd = mkdtempSync(join(tmpdir(), "origin-"));
    for (const [name, content] of Object.entries(files)) writeFileSync(join(cwd, name), content);
    const policyArgs = ["--product", "verikora", "--status", "development", "--code-name", "formername"];
    try {
      return await new Promise<Run>((done) => {
        const child = spawn("node", [BIN, "--origin", `http://127.0.0.1:${port}`, ...policyArgs, ...args], { cwd });
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", (chunk) => (stdout += chunk));
        child.stderr.on("data", (chunk) => (stderr += chunk));
        child.on("close", (status) => done({ status, stdout, stderr, asked }));
      });
    } finally {
      server.close();
    }
  }

  it("an origin is checked route by route with the folder rules", async () => {
    const clean = { body: "<h1>Verikora</h1><span>En développement</span>" };
    const site = {
      "/fr": clean,
      "/en": clean,
      "/fr/privacy": { body: "<p>privacy@krizaka.com</p>" },
      "/unlisted": { body: "<a href='/fr/sign-in'>x</a>" },
    };
    const byRoute = await runAgainst(site, ["--route", "/fr", "--route", "/fr/privacy"]);
    assert.equal(byRoute.status, 0, byRoute.stderr);
    assert.deepEqual(byRoute.asked.sort(), ["/fr", "/fr/privacy"]);
    const byFile = await runAgainst(site, ["--routes", "routes.json", "--route", "/fr"], {
      "routes.json": '["/fr", "/en"]',
    });
    assert.equal(byFile.status, 0, byFile.stderr);
    assert.deepEqual(byFile.asked.sort(), ["/en", "/fr"]);
  });

  it("a live page with a sign-in link, an amount, an e-mail or a dev host fails", async () => {
    const r = await runAgainst(
      {
        "/fr": { body: "<a href='/fr/sign-in'>x</a>" },
        "/fr/pricing": { body: "<p>99 $</p>" },
        "/fr/contact": { body: "<p>a@b.com</p>" },
        "/en": { body: "<p>\n<a href='https://dev.verikora.com/en'>x</a></p>" },
      },
      ["--route", "/fr", "--route", "/fr/pricing", "--route", "/fr/contact", "--route", "/en"],
    );
    assert.equal(r.status, 1);
    assert.match(r.stderr, /^\/fr:1 sign-in /m);
    assert.match(r.stderr, /^\/fr\/pricing:1 amount /m);
    assert.match(r.stderr, /^\/fr\/contact:1 email /m);
    assert.match(r.stderr, /^\/en:2 dev-host /m);
  });

  it("a public route that does not answer 200 fails", async () => {
    const r = await runAgainst(
      { "/fr": { body: "<h1>Verikora</h1>" }, "/down": { status: 503 }, "/moved": { status: 307, location: "/fr" } },
      ["--route", "/fr", "--route", "/down", "--route", "/moved", "--route", "/missing"],
    );
    assert.equal(r.status, 1);
    assert.match(r.stderr, /^\/down:0 unreachable .*503/m);
    assert.match(r.stderr, /^\/moved:0 unreachable .*307/m);
    assert.match(r.stderr, /^\/missing:0 unreachable .*404/m);
    assert.doesNotMatch(r.stderr, /^\/fr:/m);
    const silent = await runAgainst({}, ["--origin", "http://127.0.0.1:1", "--route", "/fr"]);
    assert.equal(silent.status, 1);
    assert.match(silent.stderr, /^\/fr:0 unreachable /m);
  });

  it("a 200 without a page fails", async () => {
    const site = { "/empty": { body: " \n" }, "/data": { body: "{}", type: "application/json" } };
    const r = await runAgainst(site, ["--route", "/empty", "--route", "/data"]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /^\/empty:0 unreachable .*with none/m);
    assert.match(r.stderr, /^\/data:0 unreachable .*with none/m);
  });

  it("refuses a run that would check nothing, or another host than the origin", async () => {
    const refused = async (args: string[], files?: Record<string, string>) =>
      (await runAgainst({ "/fr": {} }, args, files)).status;
    assert.equal(await refused([]), 2);
    assert.equal(await refused(["out", "--route", "/fr"]), 2);
    assert.equal(await refused(["--route", "fr"]), 2);
    assert.equal(await refused(["--route", "//example.com/fr"]), 2);
    for (const route of ["/\t/127.0.0.1:9/x", "/fr/privacy/../contact", "/fr?a=1", "/fr#a", "/\\example.com"]) {
      assert.equal(await refused(["--route", route]), 2, JSON.stringify(route));
    }
    assert.equal(await refused(["--routes", "routes.json"], { "routes.json": '{"fr":1}' }), 2);
    assert.equal(await refused(["--routes", "absent.json"]), 2);
    assert.equal(await refused(["--origin", "https://www.verikora.com/fr", "--route", "/fr"]), 2);
  });

  it("asks this machine or a site of @krizaka/org, never another host", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "origin-"));
    const org = join(cwd, "node_modules/@krizaka/org");
    mkdirSync(org, { recursive: true });
    writeFileSync(
      join(org, "package.json"),
      '{"name":"@krizaka/org","type":"module","exports":{".":{"import":"./index.js"},"./package.json":"./package.json"}}',
    );
    writeFileSync(
      join(org, "index.js"),
      'export const CODE_NAMES = { formername: "p" }; export const org = { products: [{ id: "p", status: "development" }], members: [{ urls: { site: "http://ours.invalid" } }] };',
    );
    const ask = (origin: string, from = cwd) =>
      spawnSync(
        "node",
        [BIN, "--origin", origin, "--route", "/fr", "--product", "p", "--status", "development", "--code-name", "x"],
        { encoding: "utf8", cwd: from },
      );
    const other = ask("https://www.example.com");
    assert.equal(other.status, 2);
    assert.match(other.stderr, /not a site of @krizaka\/org's catalogue/);
    const ours = ask("http://ours.invalid");
    assert.equal(ours.status, 1, "the site is asked, and does not answer");
    assert.match(ours.stderr, /^\/fr:0 unreachable /m);
    assert.equal(
      ask("https://www.example.com", mkdtempSync(join(tmpdir(), "origin-"))).status,
      2,
      "without the catalogue",
    );
  });

  it("a folder is still checked as before", () => {
    const cwd = mkdtempSync(join(tmpdir(), "export-"));
    mkdirSync(join(cwd, "out/fr"), { recursive: true });
    writeFileSync(join(cwd, "out/fr/index.html"), "<p>99 $</p>");
    const r = spawnSync("node", [BIN, "out", "--product", "p", "--status", "development", "--code-name", "x"], {
      encoding: "utf8",
      cwd,
    });
    assert.equal(r.status, 1);
    const policy = ["--product", "p", "--status", "development", "--code-name", "x"];
    for (const ignored of [
      ["--route", "/fr"],
      ["--origin", ""],
    ]) {
      const mixed = spawnSync("node", [BIN, "out", ...ignored, ...policy], { cwd });
      assert.equal(mixed.status, 2, `a folder with ${ignored[0]} is refused, not read as a folder`);
    }
    assert.match(r.stderr, /^fr[/\\]index\.html:1 amount /m);
  });
});
