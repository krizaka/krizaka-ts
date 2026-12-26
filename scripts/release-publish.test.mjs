// The publish of a release, run for real (pnpm and npm) against a registry of this test: the order, the stop, the second run.
// npm takes no version back, so a release that stops halfway must leave only packages whose dependencies are out (krizaka-internal#8354).
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
/** `api` needs `db`, `web` needs `api`: the alphabet would publish them in the wrong order. */
const PACKAGES = { api: ["db"], db: [], web: ["api"] };
const cleanups = [];
afterEach(() => cleanups.splice(0).forEach((undo) => undo()));

/** A registry that keeps what is sent to it, and answers 429 to the packages named in `refused`. */
async function registry() {
  const kept = new Map();
  const asked = [];
  const refused = new Set();
  const server = createServer((request, response) => {
    const name = decodeURIComponent(request.url.slice(1).split("?")[0]);
    const answer = (status, body) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };
    if (request.method === "PUT") {
      asked.push(name);
      let text = "";
      request.on("data", (chunk) => (text += chunk));
      request.on("end", () => {
        if (refused.has(name)) return answer(429, { error: "rate limited exceeded" });
        kept.set(name, JSON.parse(text));
        return answer(201, { ok: true });
      });
      return;
    }
    if (kept.has(name)) answer(200, kept.get(name));
    else answer(404, { error: "not found" });
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  cleanups.push(() => server.close());
  return { port: server.address().port, kept, asked, refused };
}

function write(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
}

/** A workspace with the three packages and the release command of this repository. */
function workspace(port) {
  const dir = mkdtempSync(join(tmpdir(), "release-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  write(join(dir, "package.json"), {
    name: "root",
    version: "0.0.0",
    private: true,
    packageManager: root.packageManager,
  });
  write(join(dir, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");
  write(join(dir, "user.npmrc"), `//127.0.0.1:${port}/:_authToken=of-this-test\n`);
  for (const [name, needs] of Object.entries(PACKAGES)) {
    const dependencies = Object.fromEntries(needs.map((need) => [`@t/${need}`, "workspace:^"]));
    write(join(dir, "packages", name, "package.json"), { name: `@t/${name}`, version: "2.0.0", dependencies });
  }
  return dir;
}

/** The environment without the credentials of a job: in the Release workflow npm would try them on the registry of this test. */
function environment(dir, port) {
  const kept = Object.entries(process.env).filter(([key]) => !/^(npm_|pnpm_|ACTIONS_|NODE_AUTH)/i.test(key));
  return {
    ...Object.fromEntries(kept),
    npm_config_registry: `http://127.0.0.1:${port}/`,
    npm_config_userconfig: join(dir, "user.npmrc"),
    npm_config_cache: join(dir, "cache"),
  };
}

function run(command, dir, port) {
  return new Promise((done) => {
    const options = { cwd: dir, env: environment(dir, port), encoding: "utf8" };
    execFile("/bin/sh", ["-c", command], options, (error, stdout, stderr) =>
      done({ code: error?.code ?? 0, text: stdout + stderr }),
    );
  });
}

/** The release command, in a workspace whose packages are linked to each other as in the job. */
async function release(dir, port) {
  const linked = await run("pnpm install --offline --ignore-scripts", dir, port);
  expect(linked.code, linked.text).toBe(0);
  return run(root.scripts["release:publish"], dir, port);
}

describe("release:publish", () => {
  it("publishes a package after those it needs, and once", { timeout: 60_000 }, async () => {
    const npm = await registry();
    const first = await release(workspace(npm.port), npm.port);
    expect(first.code, first.text).toBe(0);
    expect(npm.asked).toEqual(["@t/db", "@t/api", "@t/web"]);
    expect(npm.kept.get("@t/api").versions["2.0.0"].dependencies).toEqual({ "@t/db": "^2.0.0" });
  });

  it("stops at the first refusal of npm, and a second run publishes only the rest", { timeout: 60_000 }, async () => {
    const npm = await registry();
    const dir = workspace(npm.port);
    npm.refused.add("@t/api");
    const stopped = await release(dir, npm.port);
    expect(stopped.code).not.toBe(0);
    expect(stopped.text).toContain("E429");
    expect(npm.asked).toEqual(["@t/db", "@t/api"]);

    npm.refused.clear();
    npm.asked.length = 0;
    const again = await release(dir, npm.port);
    expect(again.code, again.text).toBe(0);
    expect(npm.asked).toEqual(["@t/api", "@t/web"]);
  });
});
