// `krizaka-architecture code <repo-path> [--component id] [--out code.json]`: the levels under a container, from the code index.
// Exit 0 when read, 1 when the repository has no index or no such component, 2 on a bad call.
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import { buildCode, CodeIndexError, codeOfComponent } from "./code.mjs";

const USAGE = "usage: krizaka-architecture code <repo-path> [--component id] [--out file.json]";
const OPTIONS = { component: { type: "string" }, out: { type: "string" } };
const say = (message, status) => {
  console.error(message);
  return status;
};

function callOf(args) {
  try {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: OPTIONS });
    const [path, ...rest] = positionals;
    return path && !rest.length && existsSync(resolve(path)) ? { root: resolve(path), ...values } : undefined;
  } catch {
    return undefined;
  }
}

function read(root) {
  try {
    return { code: buildCode(root) };
  } catch (error) {
    if (error instanceof CodeIndexError) return { refusal: error.message };
    throw error;
  }
}

/** Runs the command; returns its exit status. */
export function runCode(args) {
  const call = callOf(args);
  if (!call) return say(USAGE, 2);
  const { code, refusal } = read(call.root);
  if (refusal) return say(refusal, 1);
  const result = call.component ? codeOfComponent(code, call.component) : code;
  if (!result) return say(`no component "${call.component}" in ${code.repo}`, 1);
  const json = `${JSON.stringify(result, null, 2)}\n`;
  if (!call.out) {
    process.stdout.write(json);
    return 0;
  }
  writeFileSync(resolve(call.out), json);
  const counts = `${code.components.length} component(s), ${code.units.length} unit(s)`;
  console.log(`${code.repo}: ${counts}, index ${code.index.state} -> ${call.out}`);
  return 0;
}
