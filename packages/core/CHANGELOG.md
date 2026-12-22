# @lerna-labs/hydra-sdk

## 2.1.0

### Minor Changes

- 3def87d: Add `createBlockfrostProvider`, and an optional `BLOCKFROST_API_URL` read by `Wrangler`. When it is set, layer 1 calls go to that URL, with or without `/api/v0`, carrying `BLOCKFROST_API_KEY` in the `project_id` header, as Iagon Insight requires. `getAdmin` takes the URL as an optional second argument. With the URL unset, both current forms of `BLOCKFROST_API_KEY` behave as before. When `BLOCKFROST_API_URL` is set, a `BLOCKFROST_API_KEY` that is itself a base URL is refused with an error, so a key carried in one host is never sent to another. A key in a known provider's format (Blockfrost, Iagon Insight or Nexus) is sent only to that provider's own host and is refused for any other `BLOCKFROST_API_URL`; a key of any other format is allowed to any host.

### Patch Changes

- 58792a0: Document that `BLOCKFROST_API_KEY`, and the project ID argument of `getAdmin`, may be the full base URL of a Blockfrost-compatible endpoint such as Demeter, and cover both forms with tests. A value starting with `http://` or `https://` is used as the base URL as given, and a plain project ID still goes to blockfrost.io.
- ec9c6e7: Fix `HydraMonitor` throwing `TypeError: this._events.push is not a function` on the next message after its last event listener was removed, including the temporary listeners added by `waitForStatus` and the message waits. The recent-message buffer no longer shares a field name with the event emitter's listener table, so `recentEvents` keeps its contents.
- 00dc1a3: Set `utxoCostPerByte` and both `executionUnitPrices` values to 0 in the preprod head ledger parameters, matching the mainnet and offline configs, so outputs inside the head carry no minimum ada and a transaction that burns a token held in a token-only output is value-conserved. The preprod end-to-end guide now states this requirement.
- 95cea21: Declare the Apache-2.0 license in package.json and include the LICENSE file in the published tarball.
- 8c1029b: Raise the declared `ws` range to `^8.23.0`, so consumers resolve a `ws` that excludes the versions affected by GHSA-37g9-w4hg-h9qr.

## 2.0.2

### Patch Changes

- dcee326: `HydraHttpClient` no longer uses a regular expression to strip trailing slashes from the base URL passed to its constructor. The pattern could take quadratic time on a URL containing a long run of `/` characters, so a caller passing an unbounded string could tie up the event loop. The trailing slashes are now removed with a linear scan that runs in time proportional to the input length regardless of its shape.
- 7b80d4f: `Wrangler` no longer requires `BLOCKFROST_API_KEY` at construction. The Blockfrost provider is now created on the first layer 1 operation (`incrementalCommit` and the deposit methods), which still throws `Missing required environment variable: BLOCKFROST_API_KEY` when the variable is unset. Layer 2 only callers can construct and use a `Wrangler` without a Blockfrost key.
- 680dd88: Move `@meshsdk/core` and `@meshsdk/core-cst` from the exact pin 1.9.0-beta.99 to the exact pin 1.9.1. The npm CLI no longer ships in the package's dependency tree, so consumers no longer install a bundled copy of `ip-address` or `undici` through it.

## 2.0.1

### Patch Changes

- 66cc80e: Clear the 73 open dependency security advisories across the workspace. axios moves to `^1.18.0` and ws to `^8.21.0`; ws is a declared runtime dependency of the published SDK, so its accepted range changes for consumers. uuid moves to `^11.1.1` in the orchestrator. The remaining fixes are transitive and land through the root `overrides` block: undici, brace-expansion, glob, ip-address, lodash, path-to-regexp, form-data, qs, picomatch, postcss-selector-parser, js-yaml, linkify-it, markdown-it, follow-redirects and body-parser. The bundled npm CLI moves from 10.9.9 to 11.19.1, which brings patched copies of pacote, sigstore, `@sigstore/core` and ip-address into the tree. Those four exist only inside npm's own bundled dependencies, where a direct override cannot reach them.

  ip-address moves from 9.x to 10.x, and that changes behavior. The fix for CVE-2026-69192 rejects IPv4 addresses whose octets carry a leading zero rather than reading them as decimal, so pool relay addresses written in that form are now rejected by `@cardano-sdk/core` instead of being misparsed.

- f04c12e: Pin the transitively bundled npm CLI package to 10.9.9 and override minimatch, resolving GHSA-23hp-3jrh-7fpw and a cluster of related tar and minimatch advisories. tar and minimatch were reachable only through npm's own bundled dependencies, which a direct override cannot patch; moving npm itself to a version that ships patched tar and minimatch clears them. This is a build tooling change only; no published package contents are affected.
- 3e9926a: Bump the vitest devDependency to 4.1.11, resolving GHSA-5xrq-8626-4rwp, a critical vulnerability that let vitest's UI dev server be used for arbitrary file read and code execution. This is a build and test tooling change only; no published package contents are affected.
- 8d2945c: Refresh the lockfile so yaml resolves to 2.9.0 and diff resolves to 4.0.4, clearing GHSA-48c2-rrv3-qjmp and GHSA-73rr-hh4g-fpgx. Both packages are pulled in only by dev tooling (lint-staged, typedoc, postcss-load-config for yaml; ts-node for diff), and their declared parent ranges already admitted the patched versions, so no override was needed. This is a build and test tooling change only; no published package contents are affected.
- 94b4818: Raise the `brace-expansion@1` override floor from `^1.1.16` to `^1.1.18`, closing GHSA-rgw5-rvv9-x895: the old floor admitted 1.1.16 and 1.1.17, both vulnerable, and only resolved to a patched version because npm happened to pick the newest release in range.

  Raise the declared `axios` range from `^1.18.0` to `^1.19.0`. Axios 1.18.0 and 1.18.1 declare `form-data: ^4.0.5`, which admits the version vulnerable to GHSA-hmw2-7cc7-3qxx; 1.19.0 and 1.20.0 declare `form-data: ^4.0.6`, the patched floor. With that raised, the root's own `form-data` override is redundant and is removed.

  The root's `follow-redirects` override is also removed: every axios version admitted by the declared range already declares `follow-redirects: ^1.16.0`, matching GHSA-r4q5-vmmm-2653's patched version, so the override restated the dependent's own constraint and added nothing.

## 2.0.0

### Minor Changes

- 57b03ab: Add rollback-resilient deposits via `Wrangler.depositResilient`, which automatically re-drafts a deposit when a submit fails on a transient stale-input error. Harden the preprod close and fanout path so the full open to fanout round-trip is proven end to end.
