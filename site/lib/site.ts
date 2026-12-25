/* Where the site is, and where it points. Structure only — the words are messages. */

export const SITE_URL = "https://ts.krizaka.com";
export const KRIZAKA_URL = "https://www.krizaka.com";
export const REPOSITORY_URL = "https://github.com/krizaka/krizaka-ts";
export const NPM_ORG_URL = "https://www.npmjs.com/org/krizaka";
/** The licence of the repository (its SPDX id), and its text there. */
export const LICENSE = "Apache-2.0";
export const LICENSE_URL = `${REPOSITORY_URL}/blob/main/LICENSE`;
/** A package's page on npm. */
export const npmPackageUrl = (name: string) => `https://www.npmjs.com/package/${name}`;
