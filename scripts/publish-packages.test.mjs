// Publish step of release.yml: OIDC first, NPM_TOKEN only as the logged fallback (same as krizaka-ui#786/#793).
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isTrustedPublisherMissing } from "./npm-publish-error.mjs";

const script = readFileSync(new URL("./publish-packages.sh", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8");
const commands = workflow
  .split("\n")
  .filter((l) => !l.trim().startsWith("#"))
  .join("\n");

describe("publish-packages.sh", () => {
  it("tries OIDC first, then NPM_TOKEN only on an auth error, with a warning", () => {
    expect(script).toMatch(/env -u NODE_AUTH_TOKEN NPM_CONFIG_USERCONFIG=.*npm publish .*--provenance/);
    expect(script).toMatch(/::warning::\$name: trusted publisher not configured or mismatched/);
    expect(script.indexOf("env -u NODE_AUTH_TOKEN")).toBeLessThan(script.indexOf('token.npmrc" npm publish'));
    expect(script).toMatch(/scripts\/npm-publish-error\.mjs/);
    expect(script).not.toMatch(/changeset publish/);
  });
  it("builds every package before packing", () => {
    expect(script).toMatch(/turbo run build --filter='\.\/packages\/\*'/);
  });
  it("retries auth failures with the token and fails on any other error", () => {
    for (const l of [
      "npm error code ENEEDAUTH",
      "npm error 404 Not Found - PUT https://registry.npmjs.org/@krizaka%2fui",
      "package not found",
    ])
      expect(isTrustedPublisherMissing(l)).toBe(true);
    for (const l of [
      "npm error code E403 cannot publish over the previously published versions",
      "npm error code E500",
      "ETIMEDOUT",
    ])
      expect(isTrustedPublisherMissing(l)).toBe(false);
  });
});

describe("release.yml publish and deprecate", () => {
  it("publishes through the script, with id-token and the NPM_TOKEN fallback", () => {
    expect(commands).toMatch(/publish-script:\s*bash scripts\/publish-packages\.sh/);
    expect(commands).toMatch(/id-token: write/);
    expect(commands).toMatch(/NODE_AUTH_TOKEN: \$\{\{ secrets\.NPM_TOKEN \}\}/);
  });
  it("deprecates after the publish, idempotently, and never fails the run", () => {
    expect(commands.indexOf("publish-packages.sh")).toBeLessThan(commands.indexOf("npm deprecate"));
    expect(commands).toMatch(/npm view "@krizaka\/config@0\.9\.0" deprecated/);
    expect(commands).toMatch(/npm deprecate [^\n]*\|\| echo "::warning::/);
  });
});

describe("publish-packages.sh output for changesets/action (krizaka-internal#2399)", () => {
  it("prints `New tag: <name>@<version>` after each publish, OIDC or token", () => {
    expect(script).toMatch(/announce\(\) \{\s*echo "New tag: \$1"/);
    expect(script).toMatch(/published via OIDC"; announce "\$name@\$ver"/);
    expect(script).toMatch(/published via NPM_TOKEN"\s*announce "\$name@\$ver"/);
  });
  it("runs with stubbed npm and pnpm and prints the line", () => {
    const dir = mkdtempSync(join(tmpdir(), "pub-"));
    const bin = join(dir, "bin");
    mkdirSync(join(dir, "packages/demo"), { recursive: true });
    mkdirSync(bin);
    writeFileSync(join(dir, "packages/demo/package.json"), '{"name":"@krizaka/demo","version":"1.2.3"}');
    // npm view prints nothing (not on npm yet); publish succeeds; pnpm pack creates a tgz
    writeFileSync(join(bin, "npm"), '#!/usr/bin/env bash\n[[ "$1" = view ]] && exit 1\nexit 0\n');
    writeFileSync(
      join(bin, "pnpm"),
      '#!/usr/bin/env bash\nif [[ "${3:-}" = pack ]]; then dest="${@: -1}"; touch "$dest/demo.tgz"; fi\nexit 0\n',
    );
    chmodSync(join(bin, "npm"), 0o755);
    chmodSync(join(bin, "pnpm"), 0o755);
    const scriptPath = fileURLToPath(new URL("./publish-packages.sh", import.meta.url));
    const log = join(dir, "publish.log");
    const out = execFileSync("bash", [scriptPath], {
      cwd: dir,
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, PUBLISH_LOG: log, TMPDIR: dir },
      encoding: "utf8",
    });
    expect(out).toContain("New tag: @krizaka/demo@1.2.3");
    expect(readFileSync(log, "utf8")).toBe("New tag: @krizaka/demo@1.2.3\n");
  });
});
