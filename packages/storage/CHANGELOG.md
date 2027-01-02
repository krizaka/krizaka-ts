# @krizaka/storage

## 2.3.0

### Patch Changes

- @krizaka/db@2.3.0
  - @krizaka/settings@2.3.0

## 2.2.0

### Patch Changes

- @krizaka/db@2.2.0
  - @krizaka/settings@2.2.0

## 2.1.0

### Patch Changes

- @krizaka/db@2.1.0
  - @krizaka/settings@2.1.0

## 2.0.0

### Major Changes

- 26cbfc9: One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
  The jump of the number asks nothing of your code: this change alters no export.
  
  - A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
  - A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
  - A breaking change in one package is a major of all of them.

### Patch Changes

- Updated dependencies [26cbfc9]
  - @krizaka/db@2.0.0
  - @krizaka/settings@2.0.0

## 0.14.1

### Patch Changes

- Updated dependencies [dab0eff]
  - @krizaka/db@0.4.0
  - @krizaka/settings@0.7.2

## 0.14.0

### Minor Changes

- 2964025: One master key and a sealed data key per tenant, proved: a tenant's data key cannot open another tenant's object, rotating the master key re-wraps the data keys without rewriting any object, and KMS calls per document are bounded by the data-key cache (measured against the `local` key adapter, no cloud account).

## 0.13.0

### Minor Changes

- eb61e45: Add the `MalwareScanner` and `EventSource` ports (ClamAV daemon adapter, in-memory adapters, idempotent event handling) and `presignUpload`, a size-bounded S3 POST policy on `bucketStore` (`null` on stores that cannot bound it). Proved against MinIO and clamd in CI.

## 0.12.0

### Minor Changes

- f282b66: Security hardening of a typed bucket endpoint: `bucketStore` never follows a redirect (`redirect: "manual"`, a 3xx is a refusal), and outside `dev` the `s3` kind connects through the new `publicOnlyFetch` (`@krizaka/storage/node`), which judges the address at connect time. `OpenContext.endpointFetch` overrides it; the provider service builds it from its `resolve`. A consumer that opened `s3` in a `server` runtime with its own `fetch` now passes it as `endpointFetch`.

## 0.11.6

### Patch Changes

- 79a6d53: SonarCloud smells cleared (second batch), behaviour unchanged: readonly sets, linear regular expressions, `replaceAll`, optional chains. The coverage reports now include the package's own `.js` / `.mjs` sources, and `@krizaka/org` keeps its default pictures and demo cast as JSON files. A contact e-mail address with an empty domain label (`a@b..c`) is no longer accepted by `@krizaka/coupons` and `@krizaka/mail`.
- Updated dependencies [79a6d53]
  - @krizaka/settings@0.7.1

## 0.11.5

### Patch Changes

- 4d6aa9d: Security fix: `checkEndpoint` (used alone by `createProviderRegistry` and the storage settings) now judges a literal host with `isPrivateAddress`, the same SSRF rule as `checkEndpointDns`, instead of its own shorter list. It now refuses CGNAT (100.64/10), multicast, reserved, benchmarking and documentation ranges, IPv4-mapped and NAT64 addresses in hex (`[::ffff:7f00:1]`, `[64:ff9b::a00:1]`), IPv6 multicast, site-local, 6to4, Teredo and everything outside global unicast, whatever the spelling (`https://2130706433`, `https://0x7f.0.0.1`). A host name that starts with digits (`https://10.example.com`) is no longer refused by mistake. `isPrivateAddress` no longer imports `node:net`: it is pure, so the edge-safe default entry can use it.

## 0.11.4

### Patch Changes

- f8dade2: Security fix: `isPrivateAddress`, the SSRF guard behind `checkEndpointDns`, now fails closed. It refuses multicast (224/4, ff00::/8), reserved (240/4, broadcast), benchmarking (198.18/15), documentation (192.0.2/24, 198.51.100/24, 203.0.113/24, 2001:db8::/32, 3fff::/20), IETF assignments, 6to4, Teredo, deprecated site-local and every IPv6 address outside global unicast, judges an IPv4-mapped or NAT64 (64:ff9b::/96) address by the IPv4 inside it (dotted or hex), and returns `true` for a scoped address or any input that is not an IP literal. Before, a multicast address, a hostname or garbage were « not private ». The ranges are data read by `node:net`'s `BlockList`.

## 0.11.3

### Patch Changes

- 47608a3: Every app uses the `@krizaka` packages (krizaka-internal#3582). New `no-local-lib-copy` rule in an `app` set of the ast-grep pack: a function, class, type or `const` declared under a name a `@krizaka/*` package exports is refused (the names are generated from the packages' exports, `pnpm run gen:package-exports`; `// lib-allow: <reason>` for a port implementation). The « Krizaka first » dependency-cruiser preset now also generates `krizaka-first-<package>` rules from the libraries each package declares it wraps (`krizaka.facade` in its package.json, generated into `facades.json`): `@krizaka/storage` (`opendal`, `arctic`) and `@krizaka/page-audit` (`playwright-core`).

## 0.11.2

### Patch Changes

- Updated dependencies [a8e1138]
  - @krizaka/settings@0.7.0

## 0.11.1

### Patch Changes

- Updated dependencies [bc85231]
  - @krizaka/settings@0.6.0

## 0.11.0

### Minor Changes

- 8dd09b8: The managed provider kind (ADR-020): any S3-compatible bucket plus a KMS (`okms`, `aws-kms`, `local` in development), entered by the admin and sealed, with one encrypted store per tenant (`forTenant`) and a probe store for the connection test; `managedResidency` with the declared replica; the admin's controls in `@krizaka/storage/settings` (`managedStorageSettings`, `resolveManagedPolicy` tenant > plan > product > global, `providerAllowed`, `linkSeconds`, `MANAGED_PRICE_IDS`); OVHcloud Toronto and Google Cloud's Canadian regions in the region table; the Google Cloud Storage interoperability preset; `memoryKeyService({ root })`.

## 0.10.0

### Minor Changes

- 6dfa030: Per-tenant envelope encryption for the managed document storage (ADR-020 Decision 3): the `KeyService` KMS port with `memoryKeyService` and `cloudKeyService` (`aws-kms`, `okms`), `tenantVault` (a KEK per tenant kept wrapped in the database, a DEK per object version, AES-256-GCM), `tenantStore` (an `ObjectStore` under `t/<tenantId>/`), tenant and root rotation with an idempotent rewrap, `shredTenant` (crypto-shredding), `dbTenantKeyStore` on `storageSchema` v2, and the `keyServiceContract` / `tenantKeyStoreContract` test kits.

## 0.9.0

### Minor Changes

- 3add8d7: `readUpload(request, { field, maxBytes })`: reads one uploaded file from a multipart request — refuses an oversize body from `Content-Length` before reading it, then a missing, empty or too large file (`StorageError` `tooBig` / the new `noFile`). The type stays `Storage.upload`'s to decide, by magic number. Apps no longer hand-roll the size check and the form parsing.

## 0.8.1

### Patch Changes

- 2272b57: The READMEs, comments and published declarations no longer name the products that left the organisation (krizaka/.github#413, rule `no-departed-published`). The sources were cleaned in #262 with an empty changeset, so the published tarballs still carried the old text; this release replaces them. No behaviour change.
- Updated dependencies [2272b57]
  - @krizaka/settings@0.5.2

## 0.8.0

### Minor Changes

- 9254bd2: Every classic cloud through libraries (ADR-005 amendment, #235): `opendalStore` (`@krizaka/storage/opendal`, Apache OpenDAL as an optional peer) behind the port, with an allow-list of services, the endpoint and DNS checks kept, error mapping onto `STORAGE_*` and `readStream`; `CLOUD_CONNECTORS` and the Arctic-based connection flow (authorization code + PKCE S256, refresh with rotation, revocation) for Dropbox, Google Drive and OneDrive.
- 894e097: The registry opens the OpenDAL kinds and takes private kinds (ADR-005 amendment, #239): `google-drive` and `onedrive` implemented at user scope, `azblob`, `gcs`, `b2` and `webdav` at admin scope, each kind mapped to its adapter through a table; `createProviderRegistry({ kinds, adapters }).with({ kind, open })` registers a private provider without touching the core (every rule applies: scopes, runtimes, `devOnly`, url fields checked, secrets sealed); `Keyring` becomes a port (`{ keyId, wrap, unwrap }`, `localKeyring` the default, `sealWith`/`openWith`/`rewrapWith`), ready for a KMS with the stored `v2.<key_id>` format unchanged. Breaking for 0.x consumers: `openProvider` is asynchronous, and the old `Keyring` type (`{ keys, legacy }`) is renamed `LocalKeys`.

### Patch Changes

- Updated dependencies [ce40b60]
  - @krizaka/db@0.3.1

## 0.7.0

### Minor Changes

- e8f4ec7: `storageSettings` has `storage.userConnectors` (flag, **off by default**): the admin's policy on whether people may connect their own cloud (Dropbox, an S3 of their own). `userConnectorsAllowed(read)` reads it; anything but an explicit `true` is off.

### Patch Changes

- Updated dependencies [0d19b64]
  - @krizaka/db@0.3.0
  - @krizaka/settings@0.5.1

## 0.6.0

### Minor Changes

- 2b30ee8: Dropbox as a user-scope provider (ADR-005, slice 4): `dropboxStore` (App folder, upload sessions above 150 MB, no signed or public link: the app streams), the OAuth 2 PKCE helpers (`pkcePair`, `dropboxAuthorizeUrl`, `exchangeDropboxCode`, `refreshDropboxToken`, `revokeDropbox`), the new code `STORAGE_DISCONNECTED` for a revoked or expired connection, and `dropbox` opened by `openProvider`.
- 76fbcf5: Providers in the database (ADR-005, slice 2), in `@krizaka/storage/provider-admin`: `storageSchema`, `dbProviderStore` / `memoryProviderStore` with a contract, `createProviderService` (create, test, set default, change key, disable, retire, rotate the vault key, bootstrap from the environment; secrets returned as set / not set, every change audited), `moveBatch` (SHA-256-verified move) and `readDual` (reads from both stores during a move).

## 0.5.0

### Minor Changes

- b4d916e: Provider registry (ADR-005, slice 1): `PROVIDER_KINDS` as data, `openProvider` with the runtime and environment guards (`devOnly` refused in `prod`, `folder` only in `dev`), `PROVINCE_OF_REGION` and `residencyLabel`, `testConnection` and `checkEndpointDns` moved from Yomizaka, and the envelope vault (`sealEnvelope`, `openEnvelope`, `rewrapEnvelope`, `keyIdOf`, `v2.` values with a `key_id`; `v1.` still opens).

## 0.4.0

### Minor Changes

- 9e54d74: `sweepOrphans(store, prefix, isReferenced, { dryRun, limit })`: deletes the files under a prefix that nothing references (leftovers of a rolled-back upload or an interrupted purge), reports scanned / orphans / deleted / failed, never stops on one failing delete.

## 0.3.1

### Patch Changes

- 33d114d: The default entry is safe on Edge and in the browser: no `node:` import, nothing reads a file. It carries the types and the port, the region table, `describeStore`, `storageNotice`, the endpoint check, `sniffType`, the key rules and the in-memory store. The adapters that hash, sign, encrypt or touch the disk (`createStorage`, `bucketStore`, `remoteStore`, `folderStore`, `encryptedStore`, `hashedName`, `seal`/`open`) are in `@krizaka/storage/node`, and `.` still resolves to them under the `node` condition, so Node code keeps working unchanged. A test bundles the default entry for the browser and fails on any `node:` or `fs` import.

## 0.3.0

### Minor Changes

- 874480e: The four pieces Yomizaka kept locally move in (#146), and the admin-over-environment rule is decided. `encryptedStore(inner, key)` (AES-256-GCM over any `ObjectStore`, key as a parameter, ciphertext only at the provider, `signedUrl`/`publicUrl` null) with `parseEncryptionKey`; the vault `seal`/`open`/`parseVaultKey` for credentials in the database; the shared region table `COUNTRY_OF_REGION` with `countryOf`, `residencyOf` and `residencyOfConfig` (Canada only when the region AND the endpoint agree, never for a Bunny-shaped zone or an unmapped region); `where(kind, active, { fixed, devOnly })`, `describeStore` and `storageNotice` (the generated residency sentence, from the configuration). New subpath `@krizaka/storage/resolve`: `resolveStorage(env, admin)` applies the admin's `storage.*` settings over the deployment's environment for any kind of data (documents, avatars), caps the signed link, and `openResolved` builds the store (encrypted when a key is given). When the environment says `none` and the admin turns keeping on, `resolveStorage` throws `StorageError` `STORAGE_KEEPING_OFF` (new codes `STORAGE_KEEPING_OFF`, `STORAGE_UNREADABLE`, `STORAGE_BAD_SECRET_KEY`): keeping is only turned on from the environment.

## 0.2.0

### Minor Changes

- fefe0d5: New packages (#44). `@krizaka/storage`: the `ObjectStore` port (`put`, `get`, `head`, `delete`, `list`, `signedUrl`, `publicUrl`), `remoteStore` (HTTP zone, token-signed links), `bucketStore` (any S3-compatible service, Signature V4 checked against AWS's vectors), `folderStore`, `memoryObjectStore`, `createStorage` (size limit passed in, declared layout, magic-number check, content-hashed names), `checkEndpoint`, `@krizaka/storage/settings` (`storage.provider` local / http / s3, limits and coordinates; `storeFromSettings`) and `objectStoreContract`. `@krizaka/video`: the `VideoProvider` port, `streamVideo` (Bunny Stream: create, delete, server-signed TUS sessions, embed and mobile view tokens, signed HLS and poster links, signed webhooks), the signing helpers and `videoProviderContract`.
