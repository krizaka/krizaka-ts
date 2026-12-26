// ts.krizaka.com is served by GitHub Pages over HTTPS. The old check still asked for the page over plain HTTP: it read a 301 on
// every push, was red each time, and had no step to tell anyone (krizaka-internal#8465).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const { jobs } = parse(readFileSync(new URL("../.github/workflows/post-deploy.yml", import.meta.url), "utf8"));
const job = jobs["post-deploy"];

describe("post-deploy.yml", () => {
  it("waits for the pushed commit on the live site, through the shared workflow pinned to a commit", () => {
    expect(job.uses).toMatch(/^krizaka\/\.github\/\.github\/workflows\/post-deploy\.yml@[0-9a-f]{40}$/);
    expect(job.with["version-url"]).toBe("https://ts.krizaka.com/build.json");
    expect(job.with.expect).toBe("${{ github.sha }}");
  });
  it("passes the org app key, so a red check is filed in krizaka-internal and never here", () => {
    expect(job.secrets).toEqual({ RELEASE_APP_PRIVATE_KEY: "${{ secrets.RELEASE_APP_PRIVATE_KEY }}" });
    expect(job.permissions).toEqual({ contents: "read" });
  });
});
