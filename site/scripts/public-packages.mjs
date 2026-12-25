/* The packages the site lists. It imports nothing, so the repository's own tests read it without the site's install. */

/** Published packages the site does not list: a product's client is not a building block for any product. The entry goes
    when the package leaves the repository. */
const NOT_ON_THE_SITE = new Set(["sovkora-client"]);

export const publicPackages = (dirs) => dirs.filter((dir) => !NOT_ON_THE_SITE.has(dir));
