# Plan: cache the upload history between runs

Spec: [2026-12-07-upload-history-cache.md](../specs/2026-12-07-upload-history-cache.md). Issue #42.

1. Tests first in `test/publicpages.test.ts`: second run reads one page; new videos on top come first with no duplicates; old, partial-with-another-limit and broken entries are not used; cache off reads every page and writes nothing; a sampled video takes the title from its own page. Watch them fail.
2. `src/ingest/uploads.ts`: `fetchUploadsCached` on top of a shared page reader that can stop at the first page holding a kept video. Kind `uploads`, one JSON file per channel, version 1, 7 days.
3. `src/ingest/youtube.ts`: use it in no-key mode behind the existing cache switch, and add the note to the report limits.
4. `src/ingest/enrich.ts`: a sampled video's watch-page title replaces the listed one.
5. README "Your data" and the `fetch.cache` comment name the new cache file.
6. Typecheck, full suite, build, example CLI. Live rerun on three large public channels before and after, timings in the pull request.
