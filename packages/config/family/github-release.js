// One GitHub release for a family's version, not one per package: thirty at a time come close to GitHub's limit of creations a minute.

/** @typedef {(path: string, body?: object) => Promise<number>} Call a GET without a body, a POST with one; resolves to the status */

/**
 * @param {string} token
 * @returns {Call}
 */
export function github(token) {
  return async (path, body) => {
    const response = await fetch(`https://api.github.com${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    return response.status;
  };
}

/**
 * Creates the release `v<version>` unless it exists.
 * @param {{ repository: string, version: string, commit: string, notes: string }} release
 * @param {Call} call
 * @returns {Promise<"created" | "exists">}
 */
export async function releaseOnGitHub({ repository, version, commit, notes }, call) {
  const tag = `v${version}`;
  if ((await call(`/repos/${repository}/releases/tags/${tag}`)) === 200) return "exists";
  const status = await call(`/repos/${repository}/releases`, {
    tag_name: tag,
    target_commitish: commit,
    name: tag,
    body: notes,
  });
  if (status !== 201) throw new Error(`GitHub answered ${status} to the release ${tag} of ${repository}`);
  return "created";
}
