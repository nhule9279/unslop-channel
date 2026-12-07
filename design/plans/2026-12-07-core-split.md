# Plan: a browser-safe scoring core

Spec: [2026-12-07-core-split.md](../specs/2026-12-07-core-split.md). Issue #26.

1. Test first (`test/core.test.ts`): walk the import graph from `src/core.ts` and fail on `node:`, `playwright-core`, `yaml` or the MCP SDK; compare `auditChannel` and `render` from the core and from the package root on the example snapshots. Watch the first fail.
2. `src/platform.ts`: `configurePlatform({ cache, loadWebpWasm })`, with `cacheGet`/`cachePut` that do nothing when no store is set.
3. Move `loadConfig` to `src/config-file.ts`; `src/ingest/cache.ts` becomes `folderCache()`; `src/ingest/image.ts` takes the WebP module from the platform.
4. `src/platform-node.ts` sets the Node defaults; the package root, CLI, MCP server and `actions.ts` import it. Tests that call ingestion directly import it too.
5. `src/core.ts` and `"./core"` in `package.json` exports; `src/index.ts` keeps every export.
6. Typecheck, full suite, build, example CLI, and one live no-key run compared with main.
