# A browser-safe scoring core

Issue: #26. Needed by #29 (browser extension, spec approved 2026-12-07). PRD: R3 architecture note, R6. No scoring, threshold or wording change, so no calibration gate.

## Why

The browser extension (R6) must run the same engine as the CLI and give the same result for the same snapshot. Today every check imports `src/config.ts`, which imports `node:fs`, `node:path` and `yaml` to read config files, so no check can be bundled for a browser. The public-page readers also write the machine cache with `node:fs` and load the WebP decoder with `node:fs` and `node:module`.

## Decision: an entry point, not a second npm package

The issue names a separate `unslop-core` package. A second package means a second version to keep in step, a second release and a second MCP-free install, for no gain to the extension, which bundles what it imports. Proposed instead: one package with a second entry point, `unslop-channel/core`, that is guaranteed free of Node-only code. If a separate package is ever needed (for example for the hosted version), it can be published from the same entry point later without moving code.

## What goes into `unslop-channel/core`

- Types, version, the default config and `resolveConfig` (merging and validating an object), `explain`, judgments.
- All checks (`src/checks/`), `genre`, `sample`, `text`, `phash`, `auditChannel`, `rankFixes`, `report` (Markdown, JSON, HTML).
- Public-page ingestion: `pages`, `watch`, `uploads`, `storyboard`, `thumbnails`, `enrich`, `fetchChannel`, with two things passed in instead of reached for:
  - a **cache store** `{ get(kind, id), put(kind, id, text) }`. The Node build passes today's folder cache; the extension will pass one over `storage.local`. Same keys, same expiry rules, so the cache rules stay in one place.
  - a **WebP decoder loader** that returns the compiled WASM module. The Node build reads the file as today; a browser passes the module from its own bundle.

## What stays Node-only

Config file loading (`loadConfig`, YAML), local files (`--from`, transcripts directory, gate files), the folder cache, the headless-Chrome caption reader, the video gate's file reading, CLI, MCP server and `actions.ts`. The gate's pure functions (`gatePitch`, `gateScript`, `gateCut`, `parseSources`) can move into the core too, but the extension's first version does not use them, so they move only if that is free.

## Code changes

1. Split `src/config.ts`: the pure part stays; `loadConfig` moves to `src/config-file.ts`. Callers in CLI, MCP and `actions.ts` import it from there.
2. `src/ingest/cache.ts` exports a `CacheStore` type and `folderCache()`; `enrich`, `uploads` and `transcripts` take the store as an option, with `folderCache()` as the Node default.
3. `src/ingest/image.ts` takes an optional WASM loader; the Node default reads the file as today.
4. New `src/core.ts` re-exports the core; `package.json` `exports` gains `"./core"`.
5. `src/index.ts` keeps every export it has today, so nothing breaks for library users.

## Proof

- A test walks the import graph from `src/core.ts` and fails on any `node:` import, `playwright-core`, `yaml` or the MCP SDK. Written first; it fails on today's code.
- Every existing test, the golden set and the calibration fixtures pass unchanged: the split moves code, it does not change it.
- A new test runs `auditChannel` from `core` and from the package root on the example snapshots and requires identical reports.
- The example CLI command and a live no-key run on one public channel give the same verdict and score as before the change.

## Highest verdict and false positives

Unchanged. No check, threshold or message changes; the golden set guards that.

## Out of scope

The extension itself (#29, Grok), a separate npm package, Deno or Bun targets.
